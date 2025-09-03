const express = require('express');
const { body, validationResult } = require('express-validator');
const { pool } = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Get all users (Admin only)
router.get('/', [authenticateToken, requireAdmin], async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search || '';
    const role = req.query.role || '';
    
    const offset = (page - 1) * limit;
    
    let whereClause = 'WHERE 1=1';
    let params = [];
    
    if (search) {
      whereClause += ' AND (username LIKE ? OR email LIKE ?)';
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm);
    }
    
    if (role) {
      whereClause += ' AND role = ?';
      params.push(role);
    }
    
    // Get total count
    const [countResult] = await pool.promise().query(
      `SELECT COUNT(*) as total FROM users ${whereClause}`,
      params
    );
    
    const totalUsers = countResult[0].total;
    const totalPages = Math.ceil(totalUsers / limit);
    
    // Get users with pagination
    const [users] = await pool.promise().query(
      `SELECT id, username, email, role, is_active, created_at FROM users ${whereClause} ORDER BY username LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    
    res.json({
      users,
      pagination: {
        currentPage: page,
        totalPages,
        totalUsers,
        hasNext: page < totalPages,
        hasPrev: page > 1
      }
    });
    
  } catch (error) {
    console.error('Users fetch error:', error);
    res.status(500).json({ message: 'Server error fetching users' });
  }
});

// Get single user by ID
router.get('/:id', [authenticateToken, requireAdmin], async (req, res) => {
  try {
    const { id } = req.params;
    
    const [users] = await pool.promise().query(
      'SELECT id, username, email, role, is_active, created_at FROM users WHERE id = ?',
      [id]
    );
    
    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({ user: users[0] });
    
  } catch (error) {
    console.error('User fetch error:', error);
    res.status(500).json({ message: 'Server error fetching user' });
  }
});

// Update user (Admin only)
router.put('/:id', [
  authenticateToken,
  requireAdmin,
  body('username').optional().isLength({ min: 3 }).trim().escape(),
  body('email').optional().isEmail().normalizeEmail(),
  body('role').optional().isIn(['user', 'admin']),
  body('is_active').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const { id } = req.params;
    const updateData = req.body;
    
    // Check if user exists
    const [existingUsers] = await pool.promise().query(
      'SELECT * FROM users WHERE id = ?',
      [id]
    );
    
    if (existingUsers.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const user = existingUsers[0];
    
    // Check if username/email already exists (if changing)
    if (updateData.username && updateData.username !== user.username) {
      const [usernameCheck] = await pool.promise().query(
        'SELECT id FROM users WHERE username = ? AND id != ?',
        [updateData.username, id]
      );
      
      if (usernameCheck.length > 0) {
        return res.status(400).json({ message: 'Username already exists' });
      }
    }
    
    if (updateData.email && updateData.email !== user.email) {
      const [emailCheck] = await pool.promise().query(
        'SELECT id FROM users WHERE email = ? AND id != ?',
        [updateData.email, id]
      );
      
      if (emailCheck.length > 0) {
        return res.status(400).json({ message: 'Email already exists' });
      }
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
    
    updateValues.push(id);
    
    await pool.promise().query(
      `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );
    
    res.json({ message: 'User updated successfully' });
    
  } catch (error) {
    console.error('User update error:', error);
    res.status(500).json({ message: 'Server error updating user' });
  }
});

// Deactivate/Activate user (Admin only)
router.patch('/:id/toggle-status', [authenticateToken, requireAdmin], async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if user exists
    const [existingUsers] = await pool.promise().query(
      'SELECT id, is_active FROM users WHERE id = ?',
      [id]
    );
    
    if (existingUsers.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const user = existingUsers[0];
    const newStatus = !user.is_active;
    
    await pool.promise().query(
      'UPDATE users SET is_active = ? WHERE id = ?',
      [newStatus, id]
    );
    
    res.json({ 
      message: `User ${newStatus ? 'activated' : 'deactivated'} successfully`,
      is_active: newStatus
    });
    
  } catch (error) {
    console.error('User status toggle error:', error);
    res.status(500).json({ message: 'Server error toggling user status' });
  }
});

// Get user's borrowed books
router.get('/:id/books', [authenticateToken], async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if user is requesting their own books or is admin
    if (req.user.id != id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    const [transactions] = await pool.promise().query(
      `SELECT t.*, b.title, b.author, b.category, b.cover_image
       FROM transactions t
       JOIN books b ON t.book_id = b.id
       WHERE t.user_id = ?
       ORDER BY t.issue_date DESC`,
      [id]
    );
    
    res.json({ transactions });
    
  } catch (error) {
    console.error('User books fetch error:', error);
    res.status(500).json({ message: 'Server error fetching user books' });
  }
});

module.exports = router;
