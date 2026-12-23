// import rateLimit from 'express-rate-limit'
// // Limit per logged-in user (not per IP). Use after `protect`.
// export const perUser = (limit, windowMs, message) => rateLimit({ windowMs, limit, keyGenerator: (req) => String(req.user._id), message: { message }, validate: { keyGeneratorIpFallback: false } })

import rateLimit from 'express-rate-limit'

// Limit per logged-in user (not per IP). Use after `protect`.
export const perUser = (limit, windowMs, message) =>
    rateLimit({
        windowMs,
        limit,
        keyGenerator: (req) => String(req.user._id),
        message: { message }
    })
