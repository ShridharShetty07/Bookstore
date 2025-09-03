const express = require('express');
const { body, validationResult } = require('express-validator');
const { pool } = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Get all books with pagination and search
router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search || '';
    const category = req.query.category || '';
    
    const offset = (page - 1) * limit;
    
    let whereClause = 'WHERE 1=1';
    let params = [];
    
    if (search) {
      whereClause += ' AND (title LIKE ? OR author LIKE ? OR category LIKE ?)';
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }
    
    if (category) {
      whereClause += ' AND category = ?';
      params.push(category);
    }
    
    // Get total count
    const [countResult] = await pool.promise().query(
      `SELECT COUNT(*) as total FROM books ${whereClause}`,
      params
    );
    
    const totalBooks = countResult[0].total;
    const totalPages = Math.ceil(totalBooks / limit);
    
    // Get books with pagination
    const [books] = await pool.promise().query(
      `SELECT * FROM books ${whereClause} ORDER BY title LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    
    // Get unique categories for filter
    const [categories] = await pool.promise().query(
      'SELECT DISTINCT category FROM books ORDER BY category'
    );
    
    res.json({
      books,
      pagination: {
        currentPage: page,
        totalPages,
        totalBooks,
        hasNext: page < totalPages,
        hasPrev: page > 1
      },
      categories: categories.map(c => c.category)
    });
    
  } catch (error) {
    console.error('Books fetch error:', error);
    res.status(500).json({ message: 'Server error fetching books' });
  }
});

// Get single book by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const [books] = await pool.promise().query(
      'SELECT * FROM books WHERE id = ?',
      [id]
    );
    
    if (books.length === 0) {
      return res.status(404).json({ message: 'Book not found' });
    }
    
    res.json({ book: books[0] });
    
  } catch (error) {
    console.error('Book fetch error:', error);
    res.status(500).json({ message: 'Server error fetching book' });
  }
});

// Add new book (Admin only)
router.post('/', [
  authenticateToken,
  requireAdmin,
  body('title').notEmpty().trim(),
  body('author').notEmpty().trim(),
  body('category').notEmpty().trim(),
  body('isbn').optional().trim(),
  body('quantity').isInt({ min: 1 }),
  body('description').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const { title, author, category, isbn, quantity, description, cover_image } = req.body;
    
    // Check if ISBN already exists
    if (isbn) {
      const [existingBooks] = await pool.promise().query(
        'SELECT id FROM books WHERE isbn = ?',
        [isbn]
      );
      
      if (existingBooks.length > 0) {
        return res.status(400).json({ message: 'ISBN already exists' });
      }
    }
    
    const [result] = await pool.promise().query(
      `INSERT INTO books (title, author, category, isbn, quantity, available_quantity, description, cover_image) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [title, author, category, isbn, quantity, quantity, description, cover_image]
    );
    
    res.status(201).json({
      message: 'Book added successfully',
      book: {
        id: result.insertId,
        title,
        author,
        category,
        isbn,
        quantity,
        available_quantity: quantity,
        description,
        cover_image
      }
    });
    
  } catch (error) {
    console.error('Book creation error:', error);
    res.status(500).json({ message: 'Server error creating book' });
  }
});

// Update book (Admin only)
router.put('/:id', [
  authenticateToken,
  requireAdmin,
  body('title').optional().trim(),
  body('author').optional().trim(),
  body('category').optional().trim(),
  body('isbn').optional().trim(),
  body('quantity').optional().isInt({ min: 1 }),
  body('description').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const { id } = req.params;
    const updateData = req.body;
    
    // Check if book exists
    const [existingBooks] = await pool.promise().query(
      'SELECT * FROM books WHERE id = ?',
      [id]
    );
    
    if (existingBooks.length === 0) {
      return res.status(404).json({ message: 'Book not found' });
    }
    
    const book = existingBooks[0];
    
    // Check if ISBN already exists (if changing)
    if (updateData.isbn && updateData.isbn !== book.isbn) {
      const [isbnCheck] = await pool.promise().query(
        'SELECT id FROM books WHERE isbn = ? AND id != ?',
        [updateData.isbn, id]
      );
      
      if (isbnCheck.length > 0) {
        return res.status(400).json({ message: 'ISBN already exists' });
      }
    }
    
    // Calculate new available quantity
    let newAvailableQuantity = book.available_quantity;
    if (updateData.quantity !== undefined) {
      const borrowed = book.quantity - book.available_quantity;
      newAvailableQuantity = Math.max(0, updateData.quantity - borrowed);
    }
    
    // Build update query dynamically
    const updateFields = [];
    const updateValues = [];
    
    Object.keys(updateData).forEach(key => {
      if (updateData[key] !== undefined) {
        updateFields.push(`${key} = ?`);
        updateValues.push(updateData[key]);
      }
    });
    
    if (updateFields.length === 0) {
      return res.status(400).json({ message: 'No fields to update' });
    }
    
    // Add available_quantity update if quantity changed
    if (updateData.quantity !== undefined) {
      updateFields.push('available_quantity = ?');
      updateValues.push(newAvailableQuantity);
    }
    
    updateValues.push(id);
    
    await pool.promise().query(
      `UPDATE books SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );
    
    res.json({ message: 'Book updated successfully' });
    
  } catch (error) {
    console.error('Book update error:', error);
    res.status(500).json({ message: 'Server error updating book' });
  }
});

// Delete book (Admin only)
router.delete('/:id', [authenticateToken, requireAdmin], async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if book exists
    const [existingBooks] = await pool.promise().query(
      'SELECT id FROM books WHERE id = ?',
      [id]
    );
    
    if (existingBooks.length === 0) {
      return res.status(404).json({ message: 'Book not found' });
    }
    
    // Check if book is currently borrowed
    const [borrowedBooks] = await pool.promise().query(
      'SELECT id FROM transactions WHERE book_id = ? AND status = "issued"',
      [id]
    );
    
    if (borrowedBooks.length > 0) {
      return res.status(400).json({ 
        message: 'Cannot delete book that is currently borrowed' 
      });
    }
    
    await pool.promise().query('DELETE FROM books WHERE id = ?', [id]);
    
    res.json({ message: 'Book deleted successfully' });
    
  } catch (error) {
    console.error('Book deletion error:', error);
    res.status(500).json({ message: 'Server error deleting book' });
  }
});

module.exports = router;
