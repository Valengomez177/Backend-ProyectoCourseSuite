const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const generateAnonymousName = require('../utils/generateUsername');

// Registrar usuario con nombre anónimo
exports.register = async (req, res) => {
    try {
        const { password } = req.body;

        if (!password || password.length < 6) {
            return res.status(400).json({
                error: 'La contraseña debe tener al menos 6 caracteres'
            });
        }

        const username = await generateAnonymousName();
        const hashedPassword = await bcrypt.hash(password, 10);

        const user = new User({
            username,
            password: hashedPassword,
            isAnonymous: true
        });

        await user.save();

        const token = jwt.sign(
            { userId: user._id },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.status(201).json({
            message: 'Usuario registrado exitosamente',
            username,
            token,
            userId: user._id
        });
    } catch (error) {
        res.status(500).json({
            error: 'Error al registrar usuario',
            details: error.message
        });
    }
};

// Iniciar sesión
exports.login = async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({
                error: 'Usuario y contraseña requeridos'
            });
        }

        const user = await User.findOne({ username });

        if (!user) {
            return res.status(401).json({
                error: 'Credenciales inválidas'
            });
        }

        const isValidPassword = await bcrypt.compare(password, user.password);

        if (!isValidPassword) {
            return res.status(401).json({
                error: 'Credenciales inválidas'
            });
        }

        const token = jwt.sign(
            { userId: user._id },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({
            message: 'Inicio de sesión exitoso',
            token,
            userId: user._id,
            username: user.username
        });
    } catch (error) {
        res.status(500).json({
            error: 'Error al iniciar sesión',
            details: error.message
        });
    }
};

// Obtener usuario actual
exports.getMe = async (req, res) => {
    try {
        const user = await User.findById(req.userId).select('-password');

        if (!user) {
            return res.status(404).json({
                error: 'Usuario no encontrado'
            });
        }

        res.json(user);
    } catch (error) {
        res.status(500).json({
            error: 'Error al obtener usuario',
            details: error.message
        });
    }
};