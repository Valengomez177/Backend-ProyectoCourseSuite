// Agrega esta línea al principio para asegurar que lea las variables de entorno
require('dotenv').config(); 

const adminAuth = (req, res, next) => {
    try {
        // Postman debe enviar este header exacto: 'X-Admin-Token'
        const token = req.header('X-Admin-Token');

        if (!token) {
            return res.status(401).json({
                error: 'Token de administrador requerido'
            });
        }

        // Verificar que coincida con lo que pusiste en tu archivo .env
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