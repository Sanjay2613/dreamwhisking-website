const express = require("express");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3000;
const publicDir = path.join(__dirname, "public");
const dataDir = path.join(__dirname, "data");
const ordersFile = path.join(dataDir, "orders.json");

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(publicDir));

const products = [
  { id: "cake-01", name: "Chocolate Truffle Cake", category: "Cakes", price: 499, emoji: "🍫", image: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=900&q=85", description: "Soft chocolate sponge, silky ganache and a rich truffle finish." },
  { id: "cake-02", name: "Strawberry Cream Cake", category: "Cakes", price: 549, emoji: "🍓", image: "https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=900&q=85", description: "Light vanilla layers with strawberry cream and fresh berries." },
  { id: "brownie-01", name: "Fudgy Brownies", category: "Brownies", price: 299, emoji: "🍫", image: "https://images.unsplash.com/photo-1564355808539-22fda35bed7e?auto=format&fit=crop&w=900&q=85", description: "Dense, fudgy chocolate brownies with a soft centre." },
  { id: "brownie-02", name: "Walnut Brownie Box", category: "Brownies", price: 349, emoji: "🌰", image: "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=900&q=85", description: "A box of chocolate brownies finished with crunchy walnuts." },
  { id: "jar-01", name: "Chocolate Dessert Jar", category: "Dessert Jars", price: 199, emoji: "🍨", image: "https://images.unsplash.com/photo-1579954115545-a95591f28bfc?auto=format&fit=crop&w=900&q=85", description: "Chocolate cake, cream and ganache layered in a cute jar." },
  { id: "cheesecake-01", name: "Classic Cheesecake", category: "Cheesecakes", price: 399, emoji: "🍰", image: "https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=900&q=85", description: "Creamy baked cheesecake with a buttery biscuit base." },
  { id: "cupcake-01", name: "Chocolate Cupcake", category: "Cupcakes", price: 99, emoji: "🧁", image: "https://images.unsplash.com/photo-1587668178277-295251f900ce?auto=format&fit=crop&w=900&q=85", description: "Soft chocolate cupcake topped with creamy chocolate frosting." },
  { id: "waffle-01", name: "Belgian Chocolate Waffle", category: "Waffles", price: 179, emoji: "🧇", image: "https://images.unsplash.com/photo-1562376552-0d160a2f238d?auto=format&fit=crop&w=900&q=85", description: "Crispy Belgian waffle with chocolate sauce and sweet toppings." }
];

app.get("/api/products", (req, res) => {
  res.json(products);
});

app.get("/api/health", (req, res) => {
  res.json({ ok: true, service: "DreamWhisk API" });
});

app.post("/api/orders", (req, res) => {
  try {
    const { customer, items, total, source = "website" } = req.body;

    if (!customer || !customer.name || !customer.phone) {
      return res.status(400).json({ message: "Customer name and phone are required." });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "Your cart is empty." });
    }

    const safeItems = items.map(item => ({
      id: String(item.id || ""),
      name: String(item.name || ""),
      quantity: Math.max(1, Number(item.quantity || 1)),
      price: Math.max(0, Number(item.price || 0))
    }));

    const serverTotal = safeItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

    if (Number(total) !== serverTotal) {
      return res.status(400).json({ message: "Order total validation failed." });
    }

    fs.mkdirSync(dataDir, { recursive: true });
    if (!fs.existsSync(ordersFile)) fs.writeFileSync(ordersFile, "[]");

    const orders = JSON.parse(fs.readFileSync(ordersFile, "utf8"));
    const order = {
      id: `DW-${Date.now()}`,
      createdAt: new Date().toISOString(),
      source,
      customer: {
        name: String(customer.name),
        phone: String(customer.phone),
        email: String(customer.email || ""),
        address: String(customer.address || "")
      },
      items: safeItems,
      total: serverTotal,
      status: "new"
    };

    orders.push(order);
    fs.writeFileSync(ordersFile, JSON.stringify(orders, null, 2));

    res.status(201).json({
      success: true,
      orderId: order.id,
      message: "Order received successfully."
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not save the order." });
  }
});

app.get("*splat", (req, res) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

app.listen(PORT, '0.0.0.0' , () => {
  console.log(`DreamWhisk running at http://localhost:${PORT}`);
});
