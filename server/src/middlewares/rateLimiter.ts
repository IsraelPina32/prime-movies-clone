import rateLimit from "express-rate-limit";

const isDevelopment = process.env.NODE_ENV === 'development' || !process.env.NODE_ENV;
export const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: isDevelopment ? 2000 : 100, 
    message: { error: 'Too many requests, please try again later.' },
    standardHeaders: true,
    legacyHeaders: false,
    

    validate: { trustProxy: false },
});