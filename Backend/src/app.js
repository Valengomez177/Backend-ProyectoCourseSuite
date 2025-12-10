const express = require('express');
const cors = require('cors');
const connectDB = require('./config/database');
const authRoutes = require('./routes/authRoutes');
const courseRoutes = require('./routes/courseRoutes');

const app = express();

// Conectar a la base de datos
connectDB();

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rutas
app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);

// Ruta raíz
app.get('/', (req, res) => {
    res.json({
        message: 'API de Cursos de Tecnología Gratuitos',
        version: '2.0.0',
        endpoints: {
            auth: {
                register: 'POST /api/auth/register - Registrar usuario anónimo',
                login: 'POST /api/auth/login - Iniciar sesión',
                me: 'GET /api/auth/me - Obtener perfil (requiere token)'
            },
            courses: {
                getAll: 'GET /api/courses - Obtener todos los cursos (filtros: ?organismo=X&categoria=Y&nivel=Z&search=texto&sortBy=puntaje)',
                getOne: 'GET /api/courses/:id - Obtener curso específico con reviews',
                topRated: 'GET /api/courses/top-rated - Cursos mejor puntuados',
                organismos: 'GET /api/courses/organismos - Listar organismos',
                categorias: 'GET /api/courses/categorias - Listar categorías',
                create: 'POST /api/courses - Crear curso (requiere X-Admin-Token)',
                update: 'PUT /api/courses/:id - Actualizar curso (requiere X-Admin-Token)',
                delete: 'DELETE /api/courses/:id - Eliminar curso (requiere X-Admin-Token)',
                scrape: 'POST /api/courses/scrape - Actualizar DB con cursos automáticamente (requiere X-Admin-Token)',
                addReview: 'POST /api/courses/:id/review - Agregar review (requiere Authorization token de usuario)'
            }
        },
        note: 'Para operaciones de admin usa el header: X-Admin-Token. Para usuarios usa: Authorization: Bearer <token>'
    });
});

// Manejo de errores 404
app.use((req, res) => {
    res.status(404).json({ error: 'Ruta no encontrada' });
});

module.exports = app;