const mongoose = require('mongoose')

const UserSchema = new mongoose.Schema({
  name:     { type: String, required: true },
  age:      { type: Number, required: true, min: 0 },
  email:    { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role:     { type: String, enum: ['client', 'commercant'], default: 'client' },
})

module.exports = mongoose.model('User', UserSchema, 'Users')
