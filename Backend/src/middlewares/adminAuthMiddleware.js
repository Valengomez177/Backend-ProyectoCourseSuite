require('dotenv').config(); 

const adminAuth = (req, res, next) => {
    try {
        const token = req.header('X-Admin-Token');

        if (!token) {
            return res.status(401).json({
                error: 'Token de administrador requerido'
            });
        }

        if (token !== process.env.ADMIN_TOKEN) {
            return res.status(403).json({
                error: 'Token de administrador inválido'
            });
        }

        next();
    } catch (error) {
        res.status(401).json({
            error: 'Error de autenticación',
            details: error.message
        });
    }
};

module.exports = adminAuth;