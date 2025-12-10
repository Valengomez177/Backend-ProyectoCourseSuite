const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    username: String,
    rating: {
        type: Number,
        min: 1,
        max: 5,
        required: true
    },
    comment: String,
    createdAt: {
        type: Date,
        default: Date.now
    }
});

const courseSchema = new mongoose.Schema({
    nombre: {
        type: String,
        required: true
    },
    organismo: {
        type: String,
        required: true
    },
    link: {
        type: String,
        required: true
    },
    imagen: {
        type: String,
        default: 'https://via.placeholder.com/400x300?text=Curso+de+Tecnología'
    },
    puntaje: {
        type: Number,
        min: 0,
        max: 5,
        default: 0
    },
    reviews: [reviewSchema],
    totalReviews: {
        type: Number,
        default: 0
    },
    categoria: String,
    descripcion: String,
    duracion: String,
    nivel: {
        type: String,
        enum: ['Principiante', 'Intermedio', 'Avanzado'],
    },
    idioma: String,
    gratuito: {
        type: Boolean,
        default: true
    },
    certificado: {
        type: Boolean,
        default: false
    },
    tags: [String],
    createdAt: {
        type: Date,
        default: Date.now
    },
    lastUpdated: {
        type: Date,
        default: Date.now
    }
});

// Método para calcular el puntaje promedio
courseSchema.methods.calcularPuntaje = function () {
    if (this.reviews.length === 0) {
        this.puntaje = 0;
        this.totalReviews = 0;
        return;
    }

    const suma = this.reviews.reduce((acc, review) => acc + review.rating, 0);
    this.puntaje = parseFloat((suma / this.reviews.length).toFixed(1));
    this.totalReviews = this.reviews.length;
};

// Índices para búsquedas más rápidas
courseSchema.index({ nombre: 'text', descripcion: 'text' });
courseSchema.index({ organismo: 1 });
courseSchema.index({ categoria: 1 });
courseSchema.index({ puntaje: -1 });

module.exports = mongoose.model('Course', courseSchema);