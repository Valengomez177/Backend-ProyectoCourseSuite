const Course = require('../models/Course');
const axios = require('axios');
const cheerio = require('cheerio');

exports.getAllCourses = async (req, res) => {
    try {
        const { organismo, categoria, nivel, search, limit = 50, page = 1, sortBy = 'createdAt' } = req.query;
        let filter = { gratuito: true };

        if (organismo) filter.organismo = organismo;
        if (categoria && categoria !== 'Todos') {
            filter.categoria = categoria;
        }
        if (nivel) filter.nivel = nivel;
        if (search) {
            filter.$or = [
                { nombre: { $regex: search, $options: 'i' } },
                { descripcion: { $regex: search, $options: 'i' } },
                { organismo: { $regex: search, $options: 'i' } }, // Agregado para buscar por organismo
                { categoria: { $regex: search, $options: 'i' } }  // Agregado para buscar por categoria
            ];
        }

        const skip = (page - 1) * limit;

        let sort = {};
        if (sortBy === 'puntaje') {
            sort = { puntaje: -1, totalReviews: -1 };
        } else if (sortBy === 'nombre') {
            sort = { nombre: 1 };
        } else {
            sort = { createdAt: -1 };
        }

        const courses = await Course.find(filter)
            .sort(sort)
            .limit(parseInt(limit))
            .skip(skip)

        const total = await Course.countDocuments(filter);

        res.json({
            total,
            page: parseInt(page),
            totalPages: Math.ceil(total / limit),
            count: courses.length,
            courses
        });
    } catch (error) {
        res.status(500).json({
            error: 'Error al obtener cursos',
            details: error.message
        });
    }
};

exports.getCourseById = async (req, res) => {
    try {
        const course = await Course.findById(req.params.id);

        if (!course) {
            return res.status(404).json({
                error: 'Curso no encontrado'
            });
        }

        res.json(course);
    } catch (error) {
        res.status(500).json({
            error: 'Error al obtener curso',
            details: error.message
        });
    }
};

exports.createCourse = async (req, res) => {
    try {
        const course = new Course(req.body);
        await course.save();

        res.status(201).json({
            message: 'Curso creado exitosamente',
            course
        });
    } catch (error) {
        res.status(500).json({
            error: 'Error al crear curso',
            details: error.message
        });
    }
};

exports.updateCourse = async (req, res) => {
    try {
        const course = await Course.findByIdAndUpdate(
            req.params.id,
            { ...req.body, lastUpdated: Date.now() },
            { new: true, runValidators: true }
        );

        if (!course) {
            return res.status(404).json({
                error: 'Curso no encontrado'
            });
        }

        res.json({
            message: 'Curso actualizado exitosamente',
            course
        });
    } catch (error) {
        res.status(500).json({
            error: 'Error al actualizar curso',
            details: error.message
        });
    }
};

exports.deleteCourse = async (req, res) => {
    try {
        const course = await Course.findByIdAndDelete(req.params.id);

        if (!course) {
            return res.status(404).json({
                error: 'Curso no encontrado'
            });
        }

        res.json({
            message: 'Curso eliminado exitosamente',
            course
        });
    } catch (error) {
        res.status(500).json({
            error: 'Error al eliminar curso',
            details: error.message
        });
    }
};

exports.addReview = async (req, res) => {
    try {
        const { rating, comment, user, avatarSeed } = req.body;

        if (!rating || rating < 1 || rating > 5) {
            return res.status(400).json({ error: 'El rating debe estar entre 1 y 5' });
        }

        const Course = require('../models/Course');
        const course = await Course.findById(req.params.id);

        if (!course) {
            return res.status(404).json({ error: 'Curso no encontrado' });
        }

        const newReview = {
            username: user || "Anónimo",
            avatarSeed: avatarSeed || "default",
            rating: Number(rating),
            comment,
            createdAt: new Date()
        };

        course.reviews.push(newReview);

        if (course.calcularPuntaje) {
            course.calcularPuntaje();
        } else {
            const total = course.reviews.length;
            const sum = course.reviews.reduce((acc, r) => acc + r.rating, 0);
            course.puntaje = total > 0 ? (sum / total).toFixed(1) : 0;
            course.totalReviews = total;
        }

        await course.save();

        res.status(201).json({
            message: 'Review agregada exitosamente',
            course
        });

    } catch (error) {
        console.error("Error en addReview:", error); // Esto te ayudará a ver el error en la terminal
        res.status(500).json({
            error: 'Error al agregar review',
            details: error.message
        });
    }
};

exports.scrapeCourses = async (req, res) => {
    try {
        const newCourses = [];

        res.json({ message: 'Función de carga masiva ejecutada (Asegúrate de tener los arrays de datos aquí)' });

    } catch (error) {
        res.status(500).json({
            error: 'Error al actualizar cursos',
            details: error.message
        });
    }
};

exports.getOrganismos = async (req, res) => {
    try {
        const organismos = await Course.distinct('organismo');
        res.json({ organismos });
    } catch (error) {
        res.status(500).json({
            error: 'Error al obtener organismos',
            details: error.message
        });
    }
};

exports.getCategorias = async (req, res) => {
    try {
        const categorias = await Course.distinct('categoria');
        const categoriasCompletas = ['Todos', ...categorias];
        res.json({ categorias: categoriasCompletas });
    } catch (error) {
        res.status(500).json({
            error: 'Error al obtener categorías',
            details: error.message
        });
    }
};

exports.getTopRated = async (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 10;

        const courses = await Course.find({
            gratuito: true,
            totalReviews: { $gte: 1 }
        })
            .sort({ puntaje: -1, totalReviews: -1 })
            .limit(limit);

        res.json({ courses });
    } catch (error) {
        res.status(500).json({
            error: 'Error al obtener cursos mejor puntuados',
            details: error.message
        });
    }
};