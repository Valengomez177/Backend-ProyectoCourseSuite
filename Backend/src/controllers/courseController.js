const Course = require('../models/Course');
const axios = require('axios');
const cheerio = require('cheerio');

// Obtener todos los cursos con filtros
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
                { descripcion: { $regex: search, $options: 'i' } }
            ];
        }

        const skip = (page - 1) * limit;

        // Opciones de ordenamiento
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
            .select('-reviews'); // No enviar todas las reviews, solo el puntaje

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

// Obtener un curso por ID con reviews completas
exports.getCourseById = async (req, res) => {
    try {
        const course = await Course.findById(req.params.id).populate('reviews.userId', 'username');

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

// Crear un nuevo curso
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

// Actualizar un curso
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

// Eliminar un curso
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

// Agregar review a un curso
exports.addReview = async (req, res) => {
    try {
        const { rating, comment } = req.body;

        if (!rating || rating < 1 || rating > 5) {
            return res.status(400).json({
                error: 'El rating debe estar entre 1 y 5'
            });
        }

        const course = await Course.findById(req.params.id);

        if (!course) {
            return res.status(404).json({
                error: 'Curso no encontrado'
            });
        }

        // Verificar si el usuario ya dejó una review
        const existingReview = course.reviews.find(
            r => r.userId.toString() === req.userId
        );

        if (existingReview) {
            return res.status(400).json({
                error: 'Ya has dejado una review para este curso'
            });
        }

        // Obtener el usuario para el nombre
        const User = require('../models/User');
        const user = await User.findById(req.userId);

        course.reviews.push({
            userId: req.userId,
            username: user.username,
            rating,
            comment
        });

        course.calcularPuntaje();
        await course.save();

        res.status(201).json({
            message: 'Review agregada exitosamente',
            course
        });
    } catch (error) {
        res.status(500).json({
            error: 'Error al agregar review',
            details: error.message
        });
    }
};

// Actualizar base de datos de cursos automáticamente (Scraping / Carga Masiva)
exports.scrapeCourses = async (req, res) => {
    try {
        const newCourses = [];

        // --- 1. Cursos de Cisco Networking Academy ---
        const ciscoCourses = [
            {
                nombre: 'Introduction to Cybersecurity',
                organismo: 'Cisco Networking Academy',
                link: 'https://www.netacad.com/courses/cybersecurity/introduction-cybersecurity',
                imagen: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=400',
                categoria: 'Ciberseguridad',
                descripcion: 'Aprende los fundamentos de la ciberseguridad y cómo proteger sistemas',
                duracion: '15 horas',
                nivel: 'Principiante',
                idioma: 'Español',
                gratuito: true,
                certificado: true,
                tags: ['cybersecurity', 'security', 'cisco']
            },
            {
                nombre: 'Cybersecurity Essentials',
                organismo: 'Cisco Networking Academy',
                link: 'https://www.netacad.com/courses/cybersecurity/cybersecurity-essentials',
                imagen: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?w=400',
                categoria: 'Ciberseguridad',
                descripcion: 'Profundiza en técnicas avanzadas de ciberseguridad',
                duracion: '30 horas',
                nivel: 'Intermedio',
                idioma: 'Español',
                gratuito: true,
                certificado: true,
                tags: ['cybersecurity', 'network security', 'cisco']
            },
            {
                nombre: 'Networking Basics',
                organismo: 'Cisco Networking Academy',
                link: 'https://www.netacad.com/courses/networking/networking-basics',
                imagen: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=400',
                categoria: 'Redes',
                descripcion: 'Fundamentos de redes y conectividad',
                duracion: '20 horas',
                nivel: 'Principiante',
                idioma: 'Español',
                gratuito: true,
                certificado: true,
                tags: ['networking', 'cisco', 'networks']
            },
            {
                nombre: 'Introduction to IoT',
                organismo: 'Cisco Networking Academy',
                link: 'https://www.netacad.com/courses/iot/introduction-iot',
                imagen: 'https://images.unsplash.com/photo-1558346490-a72e53ae2d4f?w=400',
                categoria: 'IoT',
                descripcion: 'Introducción al Internet de las Cosas',
                duracion: '20 horas',
                nivel: 'Principiante',
                idioma: 'Español',
                gratuito: true,
                certificado: true,
                tags: ['iot', 'internet of things', 'cisco']
            }
        ];

        // --- 2. Cursos de Fundación Pescar ---
        const pescarCourses = [
            {
                nombre: 'Python desde Cero',
                organismo: 'Fundación Pescar',
                link: 'https://www.pescar.org.ar/cursos/python',
                imagen: 'https://images.unsplash.com/photo-1526379095098-d400fd0bf935?w=400',
                categoria: 'Programación',
                descripcion: 'Aprende programación en Python desde los fundamentos',
                duracion: '40 horas',
                nivel: 'Principiante',
                idioma: 'Español',
                gratuito: true,
                certificado: true,
                tags: ['python', 'programming', 'desarrollo']
            },
            {
                nombre: 'Desarrollo Web Full Stack',
                organismo: 'Fundación Pescar',
                link: 'https://www.pescar.org.ar/cursos/fullstack',
                imagen: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=400',
                categoria: 'Desarrollo Web',
                descripcion: 'Conviértete en desarrollador web completo',
                duracion: '60 horas',
                nivel: 'Intermedio',
                idioma: 'Español',
                gratuito: true,
                certificado: true,
                tags: ['web', 'fullstack', 'javascript', 'html', 'css']
            },
            {
                nombre: 'Introducción a Bases de Datos',
                organismo: 'Fundación Pescar',
                link: 'https://www.pescar.org.ar/cursos/bases-datos',
                imagen: 'https://images.unsplash.com/photo-1544383835-bda2bc66a55d?w=400',
                categoria: 'Bases de Datos',
                descripcion: 'Fundamentos de bases de datos SQL y NoSQL',
                duracion: '30 horas',
                nivel: 'Principiante',
                idioma: 'Español',
                gratuito: true,
                certificado: true,
                tags: ['database', 'sql', 'nosql']
            }
        ];

        // --- 3. Cursos adicionales de plataformas populares ---
        const additionalCourses = [
            {
                nombre: 'CS50: Introduction to Computer Science',
                organismo: 'Harvard University (edX)',
                link: 'https://www.edx.org/course/cs50s-introduction-to-computer-science',
                imagen: 'https://images.unsplash.com/photo-1516116216624-53e697fedbea?w=400',
                categoria: 'Ciencias de la Computación',
                descripcion: 'Curso introductorio de ciencias de la computación de Harvard',
                duracion: '100 horas',
                nivel: 'Principiante',
                idioma: 'Inglés',
                gratuito: true,
                certificado: false,
                tags: ['computer science', 'programming', 'harvard']
            },
            {
                nombre: 'Git y GitHub',
                organismo: 'Google (Coursera)',
                link: 'https://www.coursera.org/learn/introduction-git-github',
                imagen: 'https://images.unsplash.com/photo-1556075798-4825dfaaf498?w=400',
                categoria: 'Control de Versiones',
                descripcion: 'Aprende a usar Git y GitHub para control de versiones',
                duracion: '15 horas',
                nivel: 'Principiante',
                idioma: 'Español',
                gratuito: true,
                certificado: false,
                tags: ['git', 'github', 'version control']
            },
            {
                nombre: 'Machine Learning',
                organismo: 'Stanford University (Coursera)',
                link: 'https://www.coursera.org/learn/machine-learning',
                imagen: 'https://images.unsplash.com/photo-1555949963-aa79dcee981c?w=400',
                categoria: 'Inteligencia Artificial',
                descripcion: 'Introducción al aprendizaje automático',
                duracion: '60 horas',
                nivel: 'Avanzado',
                idioma: 'Inglés',
                gratuito: true,
                certificado: false,
                tags: ['machine learning', 'ai', 'python']
            }
        ];

        // --- 4. NUEVOS CURSOS DE COURSERA (DATA CRUDA) ---
        const courseraRawData = [
            { "institucion": "Microsoft", "nombreCurso": "Analista de datos de Microsoft Power BI", "resumen": "Habilidades que obtendrás: Inteligencia empresarial, Análisis comercial, Análisis avanzados, Visualización estadística, SQL, Diseño de bases de datos, Power BI", "metadata": "Principiante · Certificado profesional · De 3 a 6 meses", "url": "https://www.coursera.org/professional-certificates/microsoft-power-bi-data-analyst" },
            { "institucion": "Google Cloud", "nombreCurso": "Introducción a la IA Generativa", "resumen": "Habilidades que obtendrás: IA generativa, Aprendizaje profundo, Google Cloud Platform, Inteligencia artificial, Métodos de aprendizaje automático", "metadata": "Principiante · Curso · De 1 a 4 semanas", "url": "https://www.coursera.org/learn/introduction-to-generative-ai" },
            { "institucion": "Google", "nombreCurso": "Curso intensivo de Python", "resumen": "Habilidades que obtendrás: Programación informática, estructuras de datos, Scripting, Pensamiento computacional, Programación Python", "metadata": "Principiante · Curso · De 1 a 3 meses", "url": "https://www.coursera.org/learn/python-crash-course" },
            { "institucion": "Knowledge Accelerators", "nombreCurso": "De Excel hasta Power BI", "resumen": "Habilidades que obtendrás: Panel, Análisis comercial, Modelamiento de datos, KPI, Visualización interactiva, Excel, Power BI", "metadata": "Principiante · Curso · De 1 a 3 meses", "url": "https://www.coursera.org/learn/from-excel-to-power-bi" },
            { "institucion": "NVIDIA", "nombreCurso": "Introducción a las redes", "resumen": "Habilidades que obtendrás: Protocolos de red, Infraestructura de red, TCP/IP, Conmutadores de red, Arquitectura de red, Modelos OSI", "metadata": "Principiante · Curso · De 1 a 4 semanas", "url": "https://www.coursera.org/learn/introduction-to-networking-nvidia" },
            { "institucion": "IBM", "nombreCurso": "Introducción a los principios básicos de ciberseguridad", "resumen": "Habilidades que obtendrás: seguridad cibernética, Protección contra malware, Criptografía, Seguridad de datos", "metadata": "Principiante · Curso · De 1 a 4 semanas", "url": "https://www.coursera.org/learn/introduction-to-cybersecurity-essentials" },
            { "institucion": "Coursera", "nombreCurso": "Build a free website with WordPress", "resumen": "Habilidades que obtendrás: WordPress, Content Management, Web Content, Web Design", "metadata": "Intermedio · Proyecto Guiado · Menos de 2 horas", "url": "https://www.coursera.org/projects/build-free-website-wordpress" },
            { "institucion": "IBM", "nombreCurso": "Introducción a la computación en la nube", "resumen": "Habilidades que obtendrás: Informática en la nube, Tecnologías emergentes, Cloud Hosting, DevOps, Cloud Security", "metadata": "Principiante · Curso · De 1 a 3 meses", "url": "https://www.coursera.org/learn/introduction-to-cloud" },
            { "institucion": "Meta", "nombreCurso": "Programación en Python", "resumen": "Habilidades que obtendrás: Algoritmos, POO, Django, Pruebas unitarias, Python, Depuración", "metadata": "Principiante · Curso · De 1 a 3 meses", "url": "https://www.coursera.org/learn/programming-in-python" },
            { "institucion": "Infosec", "nombreCurso": "CompTIA Security+ 701", "resumen": "Habilidades que obtendrás: Respuesta ante incidentes, Gestión de riesgos, Cortafuegos, SIEM, Cifrado, Ciberataques", "metadata": "Intermedio · Curso · De 3 a 6 meses", "url": "https://www.coursera.org/learn/comptia-security-701" },
            { "institucion": "Coursera", "nombreCurso": "Introduction to Cybersecurity Fundamentals", "resumen": "Habilidades que obtendrás: Cybersecurity, Cyber Attacks, Data Security, Threat Management, Network Security", "metadata": "Principiante · Curso · De 1 a 4 semanas", "url": "https://www.coursera.org/learn/introduction-to-cybersecurity-fundamentals" },
            { "institucion": "Microsoft", "nombreCurso": "Cree una aplicación de visión por ordenador con Azure", "resumen": "Habilidades que obtendrás: Microsoft Azure, Visión artificial, IA/ML, API", "metadata": "Intermedio · Proyecto Guiado · Menos de 2 horas", "url": "https://www.coursera.org/projects/build-a-computer-vision-app-with-azure-cognitive-services" },
            { "institucion": "Google", "nombreCurso": "Administración de sistemas y servicios de infraestructura de TI", "resumen": "Habilidades que obtendrás: Informática en la nube, Administración de sistemas, Infraestructura de TI, Servidores Windows, Linux, Active Directory", "metadata": "Principiante · Curso · De 1 a 3 meses", "url": "https://www.coursera.org/learn/system-administration-it-infrastructure-services" },
            { "institucion": "Google", "nombreCurso": "Soporte de TI de Google", "resumen": "Habilidades que obtendrás: Solución de problemas de red, Git, Infraestructura de TI, Hardware, TCP/IP, Linux", "metadata": "Principiante · Certificado profesional · De 3 a 6 meses", "url": "https://www.coursera.org/professional-certificates/google-it-support" },
            { "institucion": "Google", "nombreCurso": "Introducción a Git y GitHub", "resumen": "Habilidades que obtendrás: Git, GitHub, Control de versiones, Integración continua", "metadata": "Principiante · Curso · De 1 a 4 semanas", "url": "https://www.coursera.org/learn/introduction-git-github" },
            { "institucion": "Microsoft", "nombreCurso": "Introducción a Microsoft Copilot", "resumen": "Habilidades que obtendrás: IA generativa, Automatización, IA/ML, Ingeniería de indicaciones, Copilot", "metadata": "Principiante · Curso · De 1 a 4 semanas", "url": "https://www.coursera.org/learn/introduction-to-microsoft-copilot" },
            { "institucion": "IBM", "nombreCurso": "Analista de ciberseguridad de IBM", "resumen": "Habilidades que obtendrás: Ciberinteligencia, Protección malware, Linux, SIEM, Pruebas de penetración", "metadata": "Principiante · Certificado profesional · De 3 a 6 meses", "url": "https://www.coursera.org/professional-certificates/ibm-cybersecurity-analyst" },
            { "institucion": "IBM", "nombreCurso": "Desarrollador de software de pila completa de IBM", "resumen": "Habilidades que obtendrás: HTML, Git, Kubernetes, Node.JS, Django, React, Cloud Native", "metadata": "Principiante · Certificado profesional · De 3 a 6 meses", "url": "https://www.coursera.org/professional-certificates/ibm-full-stack-cloud-developer" },
            { "institucion": "Coursera", "nombreCurso": "Convert Word to PDF with SharePoint & Power Automate", "resumen": "Habilidades que obtendrás: Document Management, Power Automate, Automation", "metadata": "Principiante · Proyecto Guiado · Menos de 2 horas", "url": "https://www.coursera.org/projects/convert-word-pdf-sharepoint-power-automate" },
            { "institucion": "Microsoft", "nombreCurso": "Introducción a los servicios en la nube de Microsoft Azure", "resumen": "Habilidades que obtendrás: Informática en la nube, Microsoft Azure, Escalabilidad, Virtualización, Máquinas virtuales", "metadata": "Principiante · Curso · De 1 a 4 semanas", "url": "https://www.coursera.org/learn/microsoft-azure-cloud-services" },
            { "institucion": "Cisco Learning and Certifications", "nombreCurso": "Seguridad de red", "resumen": "Habilidades que obtendrás: TCP/IP, Protección contra malware, Cortafuegos, Infraestructura de red, Seguridad de red", "metadata": "Mixto · Curso · De 1 a 4 semanas", "url": "https://www.coursera.org/learn/network-security" },
            { "institucion": "University of Leeds", "nombreCurso": "How to Get Into Blockchain", "resumen": "Habilidades que obtendrás: Blockchain, FinTech, Cryptography, Distributed Computing", "metadata": "Principiante · Curso · De 1 a 4 semanas", "url": "https://www.coursera.org/learn/how-to-get-into-blockchain" }
        ];

        // --- 5. FUNCIÓN PARA TRANSFORMAR LOS NUEVOS DATOS AL FORMATO DE LA DB ---
        const formattedCourseraCourses = courseraRawData.map(c => {
            // A. Extraer Nivel y Duración de "Principiante · Curso · De 1 a 3 meses"
            const metaParts = c.metadata ? c.metadata.split(' · ') : [];
            const nivelRaw = metaParts[0] || 'Principiante';
            // Si dice "Certificado", lo marcamos, si no, false
            const tieneCertificado = (c.metadata && (c.metadata.includes('Certificado') || c.metadata.includes('Certificate')));
            const duracionRaw = metaParts[metaParts.length - 1] || 'Flexible';

            // B. Inferir Categoría e Imagen basada en el título/resumen
            let categoria = 'Tecnología';
            let imagen = 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=400'; // Default Tech

            const textSearch = (c.nombreCurso + ' ' + c.resumen).toLowerCase();

            if (textSearch.includes('seguridad') || textSearch.includes('security') || textSearch.includes('ciber')) {
                categoria = 'Ciberseguridad';
                imagen = 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=400';
            } else if (textSearch.includes('cloud') || textSearch.includes('nube') || textSearch.includes('azure') || textSearch.includes('aws')) {
                categoria = 'Cloud Computing';
                imagen = 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=400';
            } else if (textSearch.includes('data') || textSearch.includes('datos') || textSearch.includes('power bi') || textSearch.includes('excel') || textSearch.includes('sql')) {
                categoria = 'Data Analytics';
                imagen = 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=400';
            } else if (textSearch.includes('python') || textSearch.includes('programación') || textSearch.includes('desarrollador') || textSearch.includes('web') || textSearch.includes('react') || textSearch.includes('node') || textSearch.includes('git') || textSearch.includes('software')) {
                categoria = 'Programación';
                imagen = 'https://images.unsplash.com/photo-1587620962725-abab7fe55159?w=400';
            } else if (textSearch.includes('ia ') || textSearch.includes('ai ') || textSearch.includes('inteligencia') || textSearch.includes('gpt') || textSearch.includes('copilot') || textSearch.includes('machine learning')) {
                categoria = 'Inteligencia Artificial';
                imagen = 'https://images.unsplash.com/photo-1677442136019-21780ecad995?w=400';
            } else if (textSearch.includes('redes') || textSearch.includes('network') || textSearch.includes('iot')) {
                categoria = 'Redes';
                imagen = 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=400';
            } else if (textSearch.includes('blockchain') || textSearch.includes('crypto')) {
                categoria = 'Blockchain';
                imagen = 'https://images.unsplash.com/photo-1621416894569-0f39ed31d247?w=400';
            }

            // C. Limpiar Tags
            let tags = [];
            if (c.resumen.includes(':')) {
                // "Habilidades que obtendrás: A, B, C" -> ["A", "B", "C"]
                const tagsRaw = c.resumen.split(':')[1];
                if (tagsRaw) {
                    tags = tagsRaw.split(',').map(t => t.trim().toLowerCase()).slice(0, 6); // Max 6 tags
                }
            }

            return {
                nombre: c.nombreCurso,
                organismo: c.institucion,
                link: c.url,
                imagen: imagen,
                categoria: categoria,
                descripcion: c.resumen,
                duracion: duracionRaw,
                nivel: nivelRaw,
                idioma: c.nombreCurso.match(/[a-zA-Z]/) ? 'Español' : 'Inglés', // Predeterminado simple
                gratuito: true,
                certificado: tieneCertificado,
                tags: tags
            };
        });

        // 6. UNIR TODO
        newCourses.push(...ciscoCourses, ...pescarCourses, ...additionalCourses, ...formattedCourseraCourses);

        let added = 0;
        let updated = 0;

        for (const courseData of newCourses) {
            const existing = await Course.findOne({
                nombre: courseData.nombre,
                organismo: courseData.organismo
            });

            if (existing) {
                await Course.findByIdAndUpdate(existing._id, {
                    ...courseData,
                    lastUpdated: Date.now()
                });
                updated++;
            } else {
                const course = new Course(courseData);
                await course.save();
                added++;
            }
        }

        res.json({
            message: 'Cursos actualizados exitosamente',
            added,
            updated,
            total: added + updated
        });
    } catch (error) {
        res.status(500).json({
            error: 'Error al actualizar cursos',
            details: error.message
        });
    }
};

// Obtener lista de organismos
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

// Obtener lista de categorías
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

// Obtener cursos mejor puntuados
exports.getTopRated = async (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 10;

        const courses = await Course.find({
            gratuito: true,
            totalReviews: { $gte: 1 }
        })
            .sort({ puntaje: -1, totalReviews: -1 })
            .limit(limit)
            .select('-reviews');

        res.json({ courses });
    } catch (error) {
        res.status(500).json({
            error: 'Error al obtener cursos mejor puntuados',
            details: error.message
        });
    }
};

exports.removeDuplicates = async (req, res) => {
    try {
        // 1. Agrupar cursos por 'nombre' y 'organismo'
        const duplicates = await Course.aggregate([
            {
                $group: {
                    _id: { 
                        nombre: "$nombre", 
                        organismo: "$organismo" 
                    },
                    uniqueIds: { $addToSet: "$_id" }, 
                    count: { $sum: 1 } 
                }
            },
            {
                $match: {
                    count: { $gt: 1 } 
                }
            }
        ]);

        let deletedCount = 0;
        let errors = 0;

        for (const group of duplicates) {
            try {
                
                const ids = group.uniqueIds;
                
                const idsToDelete = ids.slice(1); 

                if (idsToDelete.length > 0) {
                    await Course.deleteMany({ _id: { $in: idsToDelete } });
                    deletedCount += idsToDelete.length;
                }
            } catch (err) {
                console.error(`Error eliminando duplicados del grupo ${group._id.nombre}:`, err);
                errors++;
            }
        }

        res.json({
            message: 'Limpieza de duplicados completada',
            groupsFound: duplicates.length,
            coursesDeleted: deletedCount,
            errors
        });

    } catch (error) {
        res.status(500).json({
            error: 'Error al intentar eliminar duplicados',
            details: error.message
        });
    }
};