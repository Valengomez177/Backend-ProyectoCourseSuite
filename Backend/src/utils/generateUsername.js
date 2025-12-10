const User = require('../models/User');

const adjectives = [
    'Quick', 'Silent', 'Brave', 'Smart', 'Swift',
    'Bold', 'Wise', 'Cool', 'Tech', 'Cyber',
    'Digital', 'Epic', 'Rapid', 'Ninja', 'Shadow'
];

const nouns = [
    'Panda', 'Tiger', 'Eagle', 'Wolf', 'Fox',
    'Hawk', 'Bear', 'Lion', 'Coder', 'Dev',
    'Ninja', 'Dragon', 'Phoenix', 'Wizard', 'Knight'
];

const generateAnonymousName = async () => {
    let username;
    let exists = true;

    while (exists) {
        const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
        const noun = nouns[Math.floor(Math.random() * nouns.length)];
        const num = Math.floor(Math.random() * 9999);
        username = `${adj}${noun}${num}`;

        exists = await User.findOne({ username });
    }

    return username;
};

module.exports = generateAnonymousName;