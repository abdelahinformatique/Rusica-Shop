const express   = require('express')
const mongoose  = require('mongoose')
const cors      = require('cors')
const dns       = require('dns')
const bcrypt    = require('bcrypt')
const jwt       = require('jsonwebtoken')
const UserModel    = require('./models/Users')
const ProductModel = require('./models/Products')
const OrderModel   = require('./models/Orders')

require('dotenv').config();

const app  = express()
const port = process.env.PORT || 3000;
const JWT_SECRET = 'ton_secret_jwt_change_moi'

dns.setServers(['8.8.8.8', '1.1.1.1'])
app.use(cors({origin:'https://e-commerce-website-psm2op65n-rise-skill.vercel.app'}))
app.use(express.json({ limit: '10mb' }))

mongoose.connect('mongodb+srv://AbdouGH:abdouGH@cluster0.19xgcjz.mongodb.net/App?retryWrites=true&w=majority')
  .then(() => console.log('✅ MongoDB connected'))
  .catch(err => console.log('❌ Connection error:', err))

/* ── Middleware JWT ───────────────────────────────────────── */
function authMiddleware(req, res, next) {
  const authHeader = req.headers['authorization']
  if (!authHeader) return res.status(401).json({ message: 'Token manquant' })
  const token = authHeader.split(' ')[1]
  try {
    req.user = jwt.verify(token, JWT_SECRET)
    next()
  } catch {
    res.status(401).json({ message: 'Token invalide ou expiré' })
  }
}

function requireRole(role) {
  return (req, res, next) => {
    if (req.user.role !== role)
      return res.status(403).json({ message: `Accès réservé aux ${role}s` })
    next()
  }
}

/* ══════════════════════════════════════════════════════════
   AUTH
══════════════════════════════════════════════════════════ */
app.post('/register', async (req, res) => {
  try {
    const { name, age, email, password, role } = req.body
    if (!name || !age || !email || !password)
      return res.status(400).json({ message: 'Tous les champs sont obligatoires' })

    if (await UserModel.findOne({ email }))
      return res.status(400).json({ message: 'Cet email est déjà utilisé' })

    const hashedPassword = await bcrypt.hash(password, 10)
    const user = await UserModel.create({
      name, age: Number(age), email,
      password: hashedPassword,
      role: role === 'commercant' ? 'commercant' : 'client',
    })
    res.status(201).json({ message: 'Inscription réussie', userId: user._id })
  } catch (err) {
    res.status(500).json({ message: "Erreur lors de l'inscription", error: err.message })
  }
})

app.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body
    if (!email || !password)
      return res.status(400).json({ message: 'Email et mot de passe requis' })

    const user = await UserModel.findOne({ email })
    if (!user) return res.status(401).json({ message: 'Email ou mot de passe incorrect' })

    const isMatch = await bcrypt.compare(password, user.password)
    if (!isMatch) return res.status(401).json({ message: 'Email ou mot de passe incorrect' })

    const token = jwt.sign(
      { userId: user._id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '1d' }
    )
    res.json({ message: 'Connexion réussie', token, name: user.name, role: user.role })
  } catch {
    res.status(500).json({ message: 'Erreur lors de la connexion' })
  }
})

/* ══════════════════════════════════════════════════════════
   CATALOGUE PUBLIC
══════════════════════════════════════════════════════════ */
app.get('/catalogue', async (req, res) => {
  try {
    const products = await ProductModel
      .find({ stock: { $gt: 0 } })
      .populate('userId', 'name')
      .sort({ createdAt: -1 })
    res.json(products)
  } catch {
    res.status(500).json({ message: 'Erreur catalogue' })
  }
})

/* ══════════════════════════════════════════════════════════
   COMMERÇANT — Produits
══════════════════════════════════════════════════════════ */
app.get('/mes-produits', authMiddleware, requireRole('commercant'), async (req, res) => {
  try {
    const products = await ProductModel.find({ userId: req.user.userId }).sort({ createdAt: -1 })
    res.json(products)
  } catch {
    res.status(500).json({ message: 'Impossible de lire les produits' })
  }
})

app.post('/mes-produits', authMiddleware, requireRole('commercant'), async (req, res) => {
  try {
    const { nom, designation, image, prix, stock } = req.body
    if (!nom || !designation || prix === undefined)
      return res.status(400).json({ message: 'Nom, désignation et prix obligatoires' })

    const product = await ProductModel.create({
      userId: req.user.userId,
      nom, designation,
      image: image || '',
      prix: Number(prix),
      stock: Number(stock) || 0,
    })
    res.status(201).json(product)
  } catch (err) {
    res.status(500).json({ message: 'Impossible de créer le produit', error: err.message })
  }
})

app.put('/mes-produits/:id', authMiddleware, requireRole('commercant'), async (req, res) => {
  try {
    const { nom, designation, image, prix, stock } = req.body
    const product = await ProductModel.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.userId },
      { nom, designation, image, prix: Number(prix), stock: Number(stock) },
      { new: true }
    )
    if (!product) return res.status(404).json({ message: 'Produit introuvable' })
    res.json(product)
  } catch {
    res.status(500).json({ message: 'Impossible de modifier le produit' })
  }
})

app.delete('/mes-produits/:id', authMiddleware, requireRole('commercant'), async (req, res) => {
  try {
    const product = await ProductModel.findOneAndDelete({ _id: req.params.id, userId: req.user.userId })
    if (!product) return res.status(404).json({ message: 'Produit introuvable' })
    res.json({ message: 'Produit supprimé' })
  } catch {
    res.status(500).json({ message: 'Impossible de supprimer le produit' })
  }
})

/* ══════════════════════════════════════════════════════════
   COMMERÇANT — Commandes reçues
══════════════════════════════════════════════════════════ */
app.get('/mes-commandes', authMiddleware, requireRole('commercant'), async (req, res) => {
  try {
    const orders = await OrderModel
      .find({ merchantId: req.user.userId })
      .sort({ createdAt: -1 })
    res.json(orders)
  } catch {
    res.status(500).json({ message: 'Impossible de lire les commandes' })
  }
})

app.patch('/mes-commandes/:id/statut', authMiddleware, requireRole('commercant'), async (req, res) => {
  try {
    const { statut } = req.body
    const order = await OrderModel.findOneAndUpdate(
      { _id: req.params.id, merchantId: req.user.userId },
      { statut },
      { new: true }
    )
    if (!order) return res.status(404).json({ message: 'Commande introuvable' })
    res.json(order)
  } catch {
    res.status(500).json({ message: 'Impossible de modifier la commande' })
  }
})

/* ══════════════════════════════════════════════════════════
   CLIENT — Commandes
══════════════════════════════════════════════════════════ */
app.post('/commandes', authMiddleware, requireRole('client'), async (req, res) => {
  try {
    const { items, livraison } = req.body
    if (!items || items.length === 0)
      return res.status(400).json({ message: 'Panier vide' })
    if (!livraison?.nom || !livraison?.telephone || !livraison?.adresse)
      return res.status(400).json({ message: 'Les informations de livraison sont obligatoires' })

    const client = await UserModel.findById(req.user.userId)

    // Grouper par commerçant → une commande par commerçant
    const byMerchant = {}
    for (const item of items) {
      const product = await ProductModel.findById(item.productId)
      if (!product || product.stock < item.quantite)
        return res.status(400).json({ message: `Stock insuffisant pour "${item.nom}"` })
      const mid = item.merchantId.toString()
      if (!byMerchant[mid]) byMerchant[mid] = []
      byMerchant[mid].push({ ...item, prix: product.prix })
    }

    const created = []
    for (const [merchantId, orderItems] of Object.entries(byMerchant)) {
      const total = orderItems.reduce((s, i) => s + i.prix * i.quantite, 0)

      const order = await OrderModel.create({
        clientId:   req.user.userId,
        clientName: client.name,
        merchantId,
        items:      orderItems,
        livraison,
        total,
      })
      created.push(order)

      // Décrémenter le stock
      for (const item of orderItems) {
        await ProductModel.findByIdAndUpdate(item.productId, { $inc: { stock: -item.quantite } })
      }
    }
    res.status(201).json(created)
  } catch (err) {
    res.status(500).json({ message: 'Impossible de passer la commande', error: err.message })
  }
})

app.get('/mes-achats', authMiddleware, requireRole('client'), async (req, res) => {
  try {
    const orders = await OrderModel
      .find({ clientId: req.user.userId })
      .sort({ createdAt: -1 })
    res.json(orders)
  } catch {
    res.status(500).json({ message: 'Impossible de lire vos achats' })
  }
})

/* ── 404 ─────────────────────────────────────────────────── */
app.use((req, res) => {
  res.status(404).json({ message: 'Route introuvable' })
})

app.listen(port, () => console.log(`Server is running on port ${port}`))
