const express = require('express');
const router = express.Router();
const courseController = require('../controllers/courseController');
const authenticate = require('../middlewares/authMiddleware');
const adminAuth = require('../middlewares/adminAuthMiddleware');

// GET /api/courses - Obtener todos los cursos
router.get('/', courseController.getAllCourses);

// GET /api/courses/top-rated - Obtener cursos mejor puntuados
router.get('/top-rated', courseController.getTopRated);

// GET /api/courses/organismos - Obtener organismos
router.get('/organismos', courseController.getOrganismos);

// GET /api/courses/categorias - Obtener categorías
router.get('/categorias', courseController.getCategorias);

// POST /api/courses/scrape - Actualizar cursos automáticamente (requiere admin token)
router.post('/scrape', adminAuth, courseController.scrapeCourses);

// GET /api/courses/:id - Obtener un curso
router.get('/:id', courseController.getCourseById);

// POST /api/courses - Crear curso (requiere admin)
router.post('/', adminAuth, courseController.createCourse);

// PUT /api/courses/:id - Actualizar curso (requiere admin)
router.put('/:id', adminAuth, courseController.updateCourse);

// DELETE /api/courses/:id - Eliminar curso (requiere admin)
router.delete('/:id', adminAuth, courseController.deleteCourse);

// POST /api/courses/:id/review - Agregar review (requiere auth)
router.post('/:id/review', authenticate, courseController.addReview);

module.exports = router;