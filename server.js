import express from 'express';
import session from 'express-session';
import { fileURLToPath } from 'url';
import path from 'path';
import { testConnection } from './src/models/db.js';
import routes from './src/controllers/routes.js';

const NODE_ENV = process.env.NODE_ENV?.toLowerCase() || 'production';
const PORT = process.env.PORT || 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Allow Express to receive and process common POST data
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(express.static(path.join(__dirname, 'public')));

// Session middleware
app.use(
    session({
        secret: process.env.SESSION_SECRET || 'cse340-secret-key',
        resave: false,
        saveUninitialized: true,
        cookie: { maxAge: 1000 * 60 * 60 }
    })
);

// Flash message middleware
app.use((req, res, next) => {
    if (!req.session.flash) {
        req.session.flash = {};
    }

    req.flash = (type, message) => {
        if (type && message) {
            if (!req.session.flash[type]) {
                req.session.flash[type] = [];
            }
            req.session.flash[type].push(message);
            return;
        }

        if (type) {
            const messages = req.session.flash[type] || [];
            delete req.session.flash[type];
            return messages;
        }

        const allMessages = req.session.flash;
        req.session.flash = {};
        return allMessages;
    };

    res.locals.flash = req.flash;
    next();
});

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'src/views'));

app.use((req, res, next) => {
    if (NODE_ENV === 'development') {
        console.log(`${req.method} ${req.url}`);
    }
    next();
});

app.use((req, res, next) => {
    res.locals.isLoggedIn = Boolean(req.session && req.session.user);
    res.locals.user = req.session.user || null;
    res.locals.NODE_ENV = NODE_ENV;
    next();
});

app.use('/', routes);

app.use((req, res, next) => {
    const err = new Error('Page Not Found');
    err.status = 404;
    next(err);
});

app.use((err, req, res, next) => {
    console.error('Error occurred:', err.message);
    console.error('Stack trace:', err.stack);
    
    const status = err.status || 500;
    const template = status === 404 ? '404' : '500';
    
    const context = {
        title: status === 404 ? 'Page Not Found' : 'Server Error',
        error: err.message,
        stack: err.stack
    };
    
    res.status(status).render(`errors/${template}`, context);
});

app.listen(PORT, async () => {
    try {
        await testConnection();
        console.log(`Server is running at http://127.0.0.1:${PORT}`);
        console.log(`Environment: ${NODE_ENV}`);
    } catch (error) {
        console.error('Error connecting to the database:', error);
    }
});