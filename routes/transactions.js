const express = require('express');
const { body, validationResult } = require('express-validator');
const { pool } = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const moment = require('moment');

const router = express.Router();

// Get all transactions with filters (Admin only)
router.get('/', [authenticateToken, requireAdmin], async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const status = req.query.status || '';
    const userId = req.query.user_id || '';
    const bookId = req.query.book_id || '';
    const dateFrom = req.query.date_from || '';
    const dateTo = req.query.date_to || '';
    
    const offset = (page - 1) * limit;
    
    let whereClause = 'WHERE 1=1';
    let params = [];
    
    if (status) {
      whereClause += ' AND t.status = ?';
      params.push(status);
    }
    
    if (userId) {
      whereClause += ' AND t.user_id = ?';
      params.push(userId);
    }
    
    if (bookId) {
      whereClause += ' AND t.book_id = ?';
      params.push(bookId);
    }
    
    if (dateFrom) {
      whereClause += ' AND DATE(t.issue_date) >= ?';
      params.push(dateFrom);
    }
    
    if (dateTo) {
      whereClause += ' AND DATE(t.issue_date) <= ?';
      params.push(dateTo);
    }
    
    // Get total count
    const [countResult] = await pool.promise().query(
      `SELECT COUNT(*) as total FROM transactions t ${whereClause}`,
      params
    );
    
    const totalTransactions = countResult[0].total;
    const totalPages = Math.ceil(totalTransactions / limit);
    
    // Get transactions with pagination
    const [transactions] = await pool.promise().query(
      `SELECT t.*, u.username, u.email, b.title, b.author, b.category
       FROM transactions t
       JOIN users u ON t.user_id = u.id
       JOIN books b ON t.book_id = b.id
       ${whereClause}
       ORDER BY t.issue_date DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    
    res.json({
      transactions,
      pagination: {
        currentPage: page,
        totalPages,
        totalTransactions,
        hasNext: page < totalPages,
        hasPrev: page > 1
      }
    });
    
  } catch (error) {
    console.error('Transactions fetch error:', error);
    res.status(500).json({ message: 'Server error fetching transactions' });
  }
});

// Get user's own transactions
router.get('/my-transactions', [authenticateToken], async (req, res) => {
  try {
    const [transactions] = await pool.promise().query(
      `SELECT t.*, b.title, b.author, b.category, b.cover_image
       FROM transactions t
       JOIN books b ON t.book_id = b.id
       WHERE t.user_id = ?
       ORDER BY t.issue_date DESC`,
      [req.user.id]
    );
    
    res.json({ transactions });
    
  } catch (error) {
    console.error('My transactions fetch error:', error);
    res.status(500).json({ message: 'Server error fetching transactions' });
  }
});

// Issue a book
router.post('/issue', [
  authenticateToken,
  body('book_id').isInt({ min: 1 }),
  body('user_id').optional().isInt({ min: 1 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log('Validation errors:', errors.array());
      return res.status(400).json({ errors: errors.array() });
    }
    
    const { book_id, user_id } = req.body;
    const due_date = moment().add(7, 'days').format('YYYY-MM-DD'); // Automatically set delivery date to 7 days from now
    console.log('Calculated due_date:', due_date);
    const targetUserId = user_id || req.user.id;
    
    // Check if user is admin or requesting their own book
    if (req.user.role !== 'admin' && req.user.id != targetUserId) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    // Check if book exists and is available
    const [books] = await pool.promise().query(
      'SELECT * FROM books WHERE id = ?',
      [book_id]
    );
    
    if (books.length === 0) {
      return res.status(404).json({ message: 'Book not found' });
    }
    
    const book = books[0];
    if (book.available_quantity <= 0) {
      return res.status(400).json({ message: 'Book is not available for borrowing' });
    }
    
    // Check if user exists and is active
    const [users] = await pool.promise().query(
      'SELECT * FROM users WHERE id = ? AND is_active = TRUE',
      [targetUserId]
    );
    
    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found or inactive' });
    }
    
    // Check if user already has this book borrowed
    const [existingTransactions] = await pool.promise().query(
      'SELECT id FROM transactions WHERE user_id = ? AND book_id = ? AND status = "issued"',
      [targetUserId, book_id]
    );
    
    if (existingTransactions.length > 0) {
      return res.status(400).json({ message: 'User already has this book borrowed' });
    }
    
    // Create transaction
    const insertQuery = 'INSERT INTO transactions (user_id, book_id, due_date) VALUES (?, ?, ?)';
    const queryParams = [targetUserId, book_id, due_date];
    console.log('Executing SQL:', insertQuery, 'with params:', queryParams);
    const [result] = await pool.promise().query(insertQuery, queryParams);
    
    // Update book available quantity
    await pool.promise().query(
      'UPDATE books SET available_quantity = available_quantity - 1 WHERE id = ?',
      [book_id]
    );
    
    res.status(201).json({
      message: 'Book purchased successfully',
      transaction: {
        id: result.insertId,
        user_id: targetUserId,
        book_id,
        delivery_date: due_date // Renamed from due_date
      }
    });
    
  } catch (error) {
    console.error('Book purchase error:', error);
    res.status(500).json({ message: 'Server error purchasing book' });
  }
});

// Return a book
router.post('/return/:id', [authenticateToken], async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if transaction exists
    const [transactions] = await pool.promise().query(
      'SELECT * FROM transactions WHERE id = ?',
      [id]
    );
    
    if (transactions.length === 0) {
      return res.status(404).json({ message: 'Order not found' });
    }
    
    const transaction = transactions[0];
    
    // Check if user is admin or marking their own order as delivered
    if (req.user.role !== 'admin' && req.user.id != transaction.user_id) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    // Check if order is already delivered
    if (transaction.status === 'returned') {
      return res.status(400).json({ message: 'Order already delivered' });
    }
    
    // Update transaction status to 'returned' (meaning delivered)
    await pool.promise().query(
      'UPDATE transactions SET return_date = NOW(), status = "returned" WHERE id = ?',
      [id]
    );
    
    // We are no longer 'returning' books to inventory for purchases
    // await pool.promise().query(
    //   'UPDATE books SET available_quantity = available_quantity + 1 WHERE id = ?',
    //   [transaction.book_id]
    // );
    
    res.json({ message: 'Order marked as delivered successfully' });
    
  } catch (error) {
    console.error('Order delivery update error:', error);
    res.status(500).json({ message: 'Server error updating order delivery status' });
  }
});

// Get overdue books
router.get('/overdue', [authenticateToken, requireAdmin], async (req, res) => {
  try {
    const [delayedOrders] = await pool.promise().query(
      `SELECT t.*, u.username, u.email, b.title, b.author, b.category,
              DATEDIFF(NOW(), t.due_date) as days_delayed
       FROM transactions t
       JOIN users u ON t.user_id = u.id
       JOIN books b ON t.book_id = b.id
       WHERE t.status = 'issued' AND t.due_date < NOW()
       ORDER BY t.due_date ASC`
    );
    
    res.json({ delayedOrders });
    
  } catch (error) {
    console.error('Delayed orders fetch error:', error);
    res.status(500).json({ message: 'Server error fetching delayed orders' });
  }
});

// Get dashboard statistics (Admin only)
router.get('/stats/dashboard', [authenticateToken, requireAdmin], async (req, res) => {
  try {
    // Total books
    const [totalBooksResult] = await pool.promise().query(
      'SELECT COUNT(*) as total FROM books'
    );
    
    // Total users
    const [totalUsersResult] = await pool.promise().query(
      'SELECT COUNT(*) as total FROM users WHERE is_active = TRUE'
    );
    
    // Books issued today
    const [todayIssuedResult] = await pool.promise().query(
      'SELECT COUNT(*) as total FROM transactions WHERE DATE(issue_date) = CURDATE()'
    );
    
    // Delayed orders
    const [delayedResult] = await pool.promise().query(
      'SELECT COUNT(*) as total FROM transactions WHERE status = "issued" AND due_date < NOW()'
    );
    
    // Recent transactions (now orders)
    const [recentOrders] = await pool.promise().query(
      `SELECT t.*, u.username, b.title
       FROM transactions t
       JOIN users u ON t.user_id = u.id
       JOIN books b ON t.book_id = b.id
       ORDER BY t.created_at DESC
       LIMIT 5`
    );
    
    res.json({
      stats: {
        totalBooks: totalBooksResult[0].total,
        totalUsers: totalUsersResult[0].total,
        todayPurchased: todayIssuedResult[0].total, // Renamed from todayIssued
        delayedOrders: delayedResult[0].total // Renamed from overdueBooks
      },
      recentOrders
    });
    
  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({ message: 'Server error fetching dashboard stats' });
  }
});

module.exports = router;
