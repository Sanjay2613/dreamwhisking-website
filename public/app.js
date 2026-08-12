const state = {
  products: [],
  category: "All",
  search: "",
  cart: JSON.parse(localStorage.getItem("dreamwhisk-cart") || "[]")
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function money(value) {
  return Number(value).toLocaleString("en-IN");
}

function saveCart() {
  localStorage.setItem("dreamwhisk-cart", JSON.stringify(state.cart));
}

function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}

async function loadProducts() {
  try {
    const res = await fetch("/api/products");
    state.products = await res.json();
    renderProducts();
    renderCart();
  } catch {
    $("#productGrid").innerHTML = '<div class="loading">Menu could not load. Please refresh the page.</div>';
  }
}

function filteredProducts() {
  return state.products.filter(p => {
    const categoryOk = state.category === "All" || p.category === state.category;
    const searchOk = !state.search || `${p.name} ${p.category} ${p.description}`.toLowerCase().includes(state.search);
    return categoryOk && searchOk;
  });
}

function renderProducts() {
  const grid = $("#productGrid");
  const products = filteredProducts();

  if (!products.length) {
    grid.innerHTML = '<div class="loading">No dessert found. Try another search.</div>';
    return;
  }

  grid.innerHTML = products.map(p => `
    <article class="product-card">
      <div class="product-photo">
        <img src="${p.image}" alt="${p.name}" loading="lazy">
        <span class="product-tag">${p.category}</span>
      </div>
      <div class="product-body">
        <h3>${p.name}</h3>
        <p>${p.description}</p>
        <div class="product-bottom">
          <span class="price">₹${money(p.price)}</span>
          <button class="add-product" data-add="${p.id}" type="button">Add +</button>
        </div>
      </div>
    </article>
  `).join("");
}

function addToCart(id) {
  const product = state.products.find(p => p.id === id);
  if (!product) return;

  const existing = state.cart.find(item => item.id === id);
  if (existing) existing.quantity += 1;
  else state.cart.push({ id: product.id, name: product.name, price: product.price, image: product.image, quantity: 1 });

  saveCart();
  renderCart();
  toast(`${product.name} added to your cart ❤️`);
}

function changeQty(id, delta) {
  const item = state.cart.find(x => x.id === id);
  if (!item) return;
  item.quantity += delta;
  if (item.quantity <= 0) state.cart = state.cart.filter(x => x.id !== id);
  saveCart();
  renderCart();
}

function removeItem(id) {
  state.cart = state.cart.filter(x => x.id !== id);
  saveCart();
  renderCart();
  toast("Item removed from cart.");
}

function clearCart() {
  state.cart = [];
  saveCart();
  renderCart();
  toast("Cart cleared.");
}

function cartCount() {
  return state.cart.reduce((sum, x) => sum + x.quantity, 0);
}

function cartTotal() {
  return state.cart.reduce((sum, x) => sum + x.price * x.quantity, 0);
}

function renderCart() {
  const count = cartCount();
  const total = cartTotal();

  $("#navCount").textContent = count;
  $("#headerCount").textContent = count;
  $("#mobileCount").textContent = count;
  $("#summaryItems").textContent = count;
  $("#summarySubtotal").textContent = money(total);
  $("#summaryTotal").textContent = money(total);

  const box = $("#cartItems");

  if (!state.cart.length) {
    box.innerHTML = `
      <div class="empty-cart">
        <div>🛒</div>
        <h3>Your cart is waiting for something sweet.</h3>
        <p>Add your favourite dessert from the menu.</p>
        <a class="btn primary" href="#menu">Browse Menu</a>
      </div>`;
    return;
  }

  box.innerHTML = state.cart.map(item => `
    <div class="cart-row">
      <img src="${item.image}" alt="${item.name}">
      <div>
        <h3>${item.name}</h3>
        <small>₹${money(item.price)} each</small>
        <button class="remove" data-remove="${item.id}" type="button">Remove</button>
      </div>
      <div class="qty">
        <button data-minus="${item.id}" type="button">−</button>
        <b>${item.quantity}</b>
        <button data-plus="${item.id}" type="button">+</button>
      </div>
      <div class="row-total">₹${money(item.price * item.quantity)}</div>
    </div>
  `).join("");
}

function openOrderModal() {
  if (!state.cart.length) {
    toast("Add at least one dessert first ❤️");
    location.hash = "menu";
    return;
  }
  $("#orderModal").classList.add("show");
  $("#orderModal").setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

function closeOrderModal() {
  $("#orderModal").classList.remove("show");
  $("#orderModal").setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

function buildWhatsAppMessage(customer, orderId) {
  const lines = state.cart.map(item =>
    `• ${item.name} × ${item.quantity} = ₹${money(item.price * item.quantity)}`
  ).join("\n");

  return [
    "Hi DreamWhisk! ❤️",
    "",
    `Order ID: ${orderId}`,
    `Name: ${customer.name}`,
    `Phone: ${customer.phone}`,
    customer.email ? `Email: ${customer.email}` : "",
    customer.address ? `Address/Note: ${customer.address}` : "",
    "",
    "Order:",
    lines,
    "",
    `Total: ₹${money(cartTotal())}`,
    "",
    "Please confirm my order. Thank you!"
  ].filter(Boolean).join("\n");
}

async function submitOrder(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const data = Object.fromEntries(new FormData(form).entries());

  if (!/^[0-9+\-\s()]{10,16}$/.test(data.phone)) {
    toast("Please enter a valid phone number.");
    return;
  }

  const payload = {
    customer: data,
    items: state.cart,
    total: cartTotal(),
    source: "website"
  };

  const button = form.querySelector("button[type=submit]");
  button.disabled = true;
  button.innerHTML = "Saving order…";

  try {
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const result = await res.json();

    if (!res.ok) throw new Error(result.message || "Order failed");

    const message = buildWhatsAppMessage(data, result.orderId);
    window.open(`https://wa.me/918121326130?text=${encodeURIComponent(message)}`, "_blank", "noopener");

    state.cart = [];
    saveCart();
    renderCart();
    closeOrderModal();
    form.reset();
    toast(`Order ${result.orderId} saved. WhatsApp opened! ❤️`);
  } catch (error) {
    toast(error.message || "Could not place the order.");
  } finally {
    button.disabled = false;
    button.innerHTML = "Confirm & Open WhatsApp <span>→</span>";
  }
}

function setActiveNav() {
  const current = location.hash.replace("#", "") || "home";
  $$(".desktop-nav a").forEach(a => a.classList.toggle("active", a.dataset.view === current));
}

document.addEventListener("click", (event) => {
  const add = event.target.closest("[data-add]");
  if (add) addToCart(add.dataset.add);

  const plus = event.target.closest("[data-plus]");
  if (plus) changeQty(plus.dataset.plus, 1);

  const minus = event.target.closest("[data-minus]");
  if (minus) changeQty(minus.dataset.minus, -1);

  const remove = event.target.closest("[data-remove]");
  if (remove) removeItem(remove.dataset.remove);

  const category = event.target.closest("[data-category]");
  if (category) {
    state.category = category.dataset.category;
    $$(".category").forEach(btn => btn.classList.toggle("active", btn === category));
    renderProducts();
  }

  if (event.target.closest("[data-close-modal]")) closeOrderModal();

  const mobileLink = event.target.closest(".mobile-nav a");
  if (mobileLink) $("#mobileNav").classList.remove("show");
});

$("#searchInput").addEventListener("input", (e) => {
  state.search = e.target.value.trim().toLowerCase();
  renderProducts();
});

$("#clearCartBtn").addEventListener("click", clearCart);
$("#checkoutBtn").addEventListener("click", openOrderModal);
$("#orderForm").addEventListener("submit", submitOrder);

$("#headerCart").addEventListener("click", () => location.hash = "cart");

$("#mobileMenuBtn").addEventListener("click", () => {
  $("#mobileNav").classList.toggle("show");
});

window.addEventListener("hashchange", setActiveNav);
window.addEventListener("load", () => {
  setActiveNav();
  loadProducts();
});
