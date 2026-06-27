const mongoose = require('mongoose')

const OrderSchema = new mongoose.Schema({
  clientId:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  clientName: { type: String, required: true },
  merchantId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  items: [{
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    nom:       { type: String },
    prix:      { type: Number },
    quantite:  { type: Number },
  }],
  livraison: {
    nom:       { type: String, default: '' },
    telephone: { type: String, default: '' },
    adresse:   { type: String, default: '' },
  },
  total:  { type: Number, required: true },
  statut: {
    type: String,
    enum: ['en attente', 'confirmée', 'expédiée', 'livrée', 'annulée'],
    default: 'en attente',
  },
}, { timestamps: true })

module.exports = mongoose.model('Order', OrderSchema, 'Orders')
