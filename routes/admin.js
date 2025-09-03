const express = require('express');
const { pool } = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// All admin routes require admin authentication
router.use(authenticateToken, requireAdmin);

// Get admin dashboard overview
router.get('/dashboard', async (req, res) => {
  try {
    // Get basic stats
    const [totalBooksResult] = await pool.promise().query(
      'SELECT COUNT(*) as total FROM books'
    );
    
    const [totalUsersResult] = await pool.promise().query(
      'SELECT COUNT(*) as total FROM users WHERE is_active = TRUE'
    );
    
    const [todayIssuedResult] = await pool.promise().query(
      'SELECT COUNT(*) as total FROM transactions WHERE DATE(issue_date) = CURDATE()'
    );
    
    const [overdueResult] = await pool.promise().query(
      'SELECT COUNT(*) as total FROM transactions WHERE status = "issued" AND due_date < NOW()'
    );
    
    // Get recent transactions
    const [recentTransactions] = await pool.promise().query(
      `SELECT t.*, u.username, b.title, b.author
       FROM transactions t
       JOIN users u ON t.user_id = u.id
       JOIN books b ON t.book_id = b.id
       ORDER BY t.created_at DESC
       LIMIT 10`
    );
    
    // Get overdue books
    const [overdueBooks] = await pool.promise().query(
      `SELECT t.*, u.username, u.email, b.title, b.author,
              DATEDIFF(NOW(), t.due_date) as days_overdue
       FROM transactions t
       JOIN users u ON t.user_id = u.id
       JOIN books b ON t.book_id = b.id
       WHERE t.status = 'issued' AND t.due_date < NOW()
       ORDER BY t.due_date ASC
       LIMIT 10`
    );
    
    // Get popular books (most borrowed)
    const [popularBooks] = await pool.promise().query(
      `SELECT b.title, b.author, b.category, COUNT(t.id) as borrow_count
       FROM books b
       LEFT JOIN transactions t ON b.id = t.book_id
       GROUP BY b.id
       ORDER BY borrow_count DESC
       LIMIT 5`
    );
    
    res.json({
      stats: {
        totalBooks: totalBooksResult[0].total,
        totalUsers: totalUsersResult[0].total,
        todayIssued: todayIssuedResult[0].total,
        overdueBooks: overdueResult[0].total
      },
      recentTransactions,
      overdueBooks,
      popularBooks
    });
    
  } catch (error) {
    console.error('Admin dashboard error:', error);
    res.status(500).json({ message: 'Server error fetching admin dashboard' });
  }
});

// Get admin panel data for charts
router.get('/analytics', async (req, res) => {
  try {
    const { period = '30' } = req.query;
    
    // Get borrowing trends for the last N days
    const [borrowingTrends] = await pool.promise().query(
      `SELECT DATE(issue_date) as date, COUNT(*) as count
       FROM transactions
       WHERE issue_date >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
       GROUP BY DATE(issue_date)
       ORDER BY date`,
      [period]
    );
    
    // Get category distribution
    const [categoryDistribution] = await pool.promise().query(
      `SELECT category, COUNT(*) as count
       FROM books
       GROUP BY category
       ORDER BY count DESC`
    );
    
    // Get user activity
    const [userActivity] = await pool.promise().query(
      `SELECT u.username, COUNT(t.id) as transaction_count
       FROM users u
       LEFT JOIN transactions t ON u.id = t.user_id
       WHERE u.is_active = TRUE
       GROUP BY u.id
       ORDER BY transaction_count DESC
       LIMIT 10`
    );
    
    res.json({
      borrowingTrends,
      categoryDistribution,
      userActivity
    });
    
  } catch (error) {
    console.error('Admin analytics error:', error);
    res.status(500).json({ message: 'Server error fetching analytics' });
  }
});

// Get system health status
router.get('/system-health', async (req, res) => {
  try {
    // Check database connection
    let dbStatus = 'healthy';
    try {
      await pool.promise().query('SELECT 1');
    } catch (error) {
      dbStatus = 'unhealthy';
    }
    
    // Get table sizes
    const [tableSizes] = await pool.promise().query(
      `SELECT 
        table_name,
        table_rows,
        ROUND(((data_length + index_length) / 1024 / 1024), 2) AS 'size_mb'
       FROM information_schema.tables
       WHERE table_schema = ?
       ORDER BY (data_length + index_length) DESC`,
      [process.env.DB_NAME]
    );
    
    // Get recent errors (if you have a logging system)
    const recentErrors = []; // Placeholder for error logging
    
    res.json({
      status: 'healthy',
      database: dbStatus,
      tables: tableSizes,
      recentErrors,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('System health check error:', error);
    res.status(500).json({ message: 'Server error checking system health' });
  }
});

// Bulk operations
router.post('/bulk-operations', async (req, res) => {
  try {
    const { operation, items } = req.body;
    
    if (!operation || !items || !Array.isArray(items)) {
      return res.status(400).json({ message: 'Invalid bulk operation request' });
    }
    
    let result;
    
    switch (operation) {
      case 'delete_books':
        // Check if any books are currently borrowed
        const [borrowedBooks] = await pool.promise().query(
          'SELECT DISTINCT book_id FROM transactions WHERE status = "issued"'
        );
        const borrowedIds = borrowedBooks.map(b => b.book_id);
        const safeToDelete = items.filter(id => !borrowedIds.includes(id));
        
        if (safeToDelete.length === 0) {
          return res.status(400).json({ 
            message: 'No books can be deleted (all are currently borrowed)' 
          });
        }
        
        await pool.promise().query(
          'DELETE FROM books WHERE id IN (?)',
          [safeToDelete]
        );
        
        result = { deleted: safeToDelete.length, skipped: items.length - safeToDelete.length };
        break;
        
      case 'deactivate_users':
        await pool.promise().query(
          'UPDATE users SET is_active = FALSE WHERE id IN (?)',
          [items]
        );
        result = { deactivated: items.length };
        break;
        
      default:
        return res.status(400).json({ message: 'Unsupported bulk operation' });
    }
    
    res.json({
      message: 'Bulk operation completed successfully',
      result
    });
    
  } catch (error) {
    console.error('Bulk operation error:', error);
    res.status(500).json({ message: 'Server error during bulk operation' });
  }
});

module.exports = router;
