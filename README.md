# Library Management System

A comprehensive library management system built with Node.js, Express, MySQL, and modern frontend technologies. Features a user-friendly interface for browsing and borrowing books, and a powerful admin panel for managing the entire system.

## 🚀 Features

### User Features
- **User Authentication**: Register, login, and logout system
- **Book Browsing**: Search and filter books by title, author, or category
- **Book Details**: View comprehensive book information with cover images
- **Borrowing System**: Borrow and return books with automatic due date calculation
- **Personal Dashboard**: View borrowed books and track due dates
- **Responsive Design**: Mobile-friendly interface built with Bootstrap 5

### Admin Features
- **Dashboard Overview**: Real-time statistics and recent activity
- **Book Management**: Add, edit, delete, and search books
- **User Management**: View, edit, and manage user accounts
- **Transaction Management**: Issue books, track returns, and manage overdue books
- **Reports & Analytics**: Charts showing borrowing trends and category distribution
- **Bulk Operations**: Perform bulk actions on books and users

### Technical Features
- **JWT Authentication**: Secure token-based authentication
- **Role-based Access Control**: Separate admin and user permissions
- **RESTful API**: Clean and well-structured backend API
- **Database Management**: Automatic database and table creation
- **Input Validation**: Server-side validation and sanitization
- **Error Handling**: Comprehensive error handling and user feedback

## 🛠️ Technology Stack

### Backend
- **Node.js**: JavaScript runtime environment
- **Express.js**: Web application framework
- **MySQL**: Relational database
- **JWT**: JSON Web Tokens for authentication
- **bcryptjs**: Password hashing
- **express-validator**: Input validation

### Frontend
- **HTML5**: Semantic markup
- **CSS3**: Modern styling with CSS variables and animations
- **JavaScript (ES6+)**: Modern JavaScript with classes and async/await
- **Bootstrap 5**: Responsive UI framework
- **Font Awesome**: Icon library
- **Chart.js**: Data visualization

## 📋 Prerequisites

Before running this application, make sure you have the following installed:

- **Node.js** (v14 or higher)
- **MySQL** (v8.0 or higher)
- **npm** or **yarn** package manager

## 🚀 Installation & Setup

### 1. Clone the Repository
```bash
git clone <repository-url>
cd library-management-system
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Database Configuration
1. Create a MySQL database (or use an existing one)
2. Copy `config.env.example` to `config.env`
3. Update the database configuration in `config.env`:

```env
DB_HOST=localhost
DB_USER=your_mysql_username
DB_PASSWORD=your_mysql_password
DB_NAME=library_management
DB_PORT=3306
JWT_SECRET=your_super_secret_jwt_key_here
PORT=3000
```

### 4. Start the Application
```bash
# Development mode with auto-reload
npm run dev

# Production mode
npm start
```

The application will be available at:
- **Main Application**: http://localhost:3000
- **Admin Panel**: http://localhost:3000/admin

### 5. Default Admin Account
The system automatically creates a default admin account:
- **Username**: admin
- **Password**: admin123

**⚠️ Important**: Change the default password after first login!

## 📚 Database Schema

The system automatically creates the following database structure:

### Users Table
- `id`: Primary key
- `username`: Unique username
- `email`: Unique email address
- `password`: Hashed password
- `role`: User role (admin/user)
- `is_active`: Account status
- `created_at`: Account creation timestamp
- `updated_at`: Last update timestamp

### Books Table
- `id`: Primary key
- `title`: Book title
- `author`: Book author
- `category`: Book category
- `isbn`: International Standard Book Number
- `quantity`: Total copies available
- `available_quantity`: Currently available copies
- `cover_image`: Book cover image URL
- `description`: Book description
- `created_at`: Record creation timestamp
- `updated_at`: Last update timestamp

### Transactions Table
- `id`: Primary key
- `user_id`: Reference to users table
- `book_id`: Reference to books table
- `issue_date`: When the book was borrowed
- `due_date`: When the book should be returned
- `return_date`: When the book was actually returned
- `status`: Transaction status (issued/returned/overdue)
- `created_at`: Record creation timestamp

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/profile` - Get user profile
- `POST /api/auth/logout` - User logout

### Books
- `GET /api/books` - Get all books with pagination and search
- `GET /api/books/:id` - Get specific book details
- `POST /api/books` - Add new book (admin only)
- `PUT /api/books/:id` - Update book (admin only)
- `DELETE /api/books/:id` - Delete book (admin only)

### Users
- `GET /api/users` - Get all users (admin only)
- `GET /api/users/:id` - Get specific user (admin only)
- `PUT /api/users/:id` - Update user (admin only)
- `PATCH /api/users/:id/toggle-status` - Toggle user status (admin only)
- `GET /api/users/:id/books` - Get user's borrowed books

### Transactions
- `GET /api/transactions` - Get all transactions (admin only)
- `GET /api/transactions/my-transactions` - Get user's own transactions
- `POST /api/transactions/issue` - Issue a book
- `POST /api/transactions/return/:id` - Return a book
- `GET /api/transactions/overdue` - Get overdue books (admin only)
- `GET /api/transactions/stats/dashboard` - Get dashboard statistics (admin only)

### Admin
- `GET /api/admin/dashboard` - Get admin dashboard data
- `GET /api/admin/analytics` - Get analytics data
- `GET /api/admin/system-health` - Get system health status
- `POST /api/admin/bulk-operations` - Perform bulk operations

## 🎨 Customization

### Styling
- Main styles: `public/css/style.css`
- Admin styles: `public/css/admin.css`
- CSS variables for easy color customization

### Configuration
- Environment variables in `config.env`
- Database configuration in `config/database.js`
- Server configuration in `server.js`

## 🔒 Security Features

- **Password Hashing**: bcryptjs for secure password storage
- **JWT Tokens**: Secure authentication without storing sessions
- **Input Validation**: Server-side validation and sanitization
- **SQL Injection Protection**: Parameterized queries
- **CORS Configuration**: Configurable cross-origin resource sharing
- **Role-based Access**: Admin and user permission separation

## 📱 Responsive Design

The application is fully responsive and works on:
- Desktop computers
- Tablets
- Mobile phones
- All modern browsers

## 🚀 Deployment

### Environment Variables
Make sure to set the following environment variables in production:
- `NODE_ENV=production`
- `JWT_SECRET`: Strong, unique secret key
- Database credentials
- Port configuration

### Database
- Use a production MySQL server
- Set up proper database backups
- Configure connection pooling for production loads

### Security
- Use HTTPS in production
- Set up proper firewall rules
- Regular security updates
- Monitor for suspicious activity

## 🐛 Troubleshooting

### Common Issues

1. **Database Connection Error**
   - Check MySQL service is running
   - Verify database credentials in `config.env`
   - Ensure database exists

2. **Port Already in Use**
   - Change port in `config.env`
   - Kill process using the port

3. **JWT Token Issues**
   - Check `JWT_SECRET` is set
   - Clear browser localStorage
   - Restart the application

4. **Permission Denied Errors**
   - Verify user role is 'admin' for admin functions
   - Check JWT token is valid
   - Ensure user account is active

### Debug Mode
Enable debug logging by setting:
```bash
DEBUG=* npm run dev
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🙏 Acknowledgments

- Bootstrap team for the excellent UI framework
- Font Awesome for the icon library
- Chart.js for data visualization
- Express.js community for the robust web framework

## 📞 Support

For support and questions:
- Create an issue in the repository
- Check the troubleshooting section
- Review the API documentation

---

**Happy Coding! 📚✨**
