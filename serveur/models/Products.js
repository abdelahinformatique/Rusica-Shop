const mongoose = require('mongoose')

const ProductSchema = new mongoose.Schema({
  userId:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  nom:         { type: String, required: true },
  designation: { type: String, required: true },
  image:       { type: String, default: '' },
  prix:        { type: Number, required: true, min: 0 },
  stock:       { type: Number, required: true, min: 0, default: 0 },
}, { timestamps: true })

module.exports = mongoose.model('Product', ProductSchema, 'Products')
