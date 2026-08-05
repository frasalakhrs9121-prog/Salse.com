// ================================================================
// متجر حقيقي على الإنترنت باستخدام Firebase
// ================================================================

// ================================================================
// 1. إعدادات Firebase - يجب عليك تغيير هذه القيم !!!
// ================================================================
const firebaseConfig = {
  apiKey: "AIzaSyDXXXXXXXXXXXXXXXXXXXXXXXXXX",
  authDomain: "متجرك.firebaseapp.com",
  projectId: "متجرك",
  storageBucket: "متجرك.appspot.com",
  messagingSenderId: "000000000000",
  appId: "1:000000000000:web:xxxxxxxxxxxxxxxxxxxx"
};

// تهيئة Firebase
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const storage = firebase.storage();

// ================================================================
// 2. المتغيرات العامة
// ================================================================
let products = [];
let currencySymbol = localStorage.getItem('currencySymbol') || '$';
let cart = JSON.parse(localStorage.getItem('cart')) || [];
let isOnline = false;

// كلمة المرور
const ADMIN_PASSWORD = 'admin123';
let pendingFormToggle = false;

// ================================================================
// 3. مراجع DOM
// ================================================================
const grid = document.getElementById('productGrid');
const formSection = document.getElementById('productForm');
const toggleFormBtn = document.getElementById('toggleForm');
const addForm = document.getElementById('addProductForm');
const submitBtn = document.getElementById('submitProductBtn');
const uploadProgress = document.getElementById('uploadProgress');
const currencySelect = document.getElementById('currencySelect');
const customCurrency = document.getElementById('customCurrency');
const applyCurrencyBtn = document.getElementById('applyCurrency');
const searchInput = document.getElementById('searchInput');
const categoryFilter = document.getElementById('categoryFilter');
const clearFiltersBtn = document.getElementById('clearFilters');
const darkToggle = document.getElementById('darkToggle');
const cartSidebar = document.getElementById('cartSidebar');
const toggleCartBtn = document.getElementById('toggleCart');
const closeCartBtn = document.getElementById('closeCart');
const cartItemsDiv = document.getElementById('cartItems');
const cartTotalDiv = document.getElementById('cartTotal');
const cartCountSpan = document.getElementById('cartCount');
const checkoutBtn = document.getElementById('checkoutBtn');
const connectionStatus = document.getElementById('connectionStatus');
const passwordModal = document.getElementById('passwordModal');
const adminPasswordInput = document.getElementById('adminPassword');
const confirmPasswordBtn = document.getElementById('confirmPassword');
const cancelPasswordBtn = document.getElementById('cancelPassword');
const passwordError = document.getElementById('passwordError');

// ================================================================
// 4. التحقق من الاتصال بـ Firebase
// ================================================================
async function checkConnection() {
  try {
    await db.collection('products').limit(1).get();
    isOnline = true;
    connectionStatus.textContent = '🟢 متصل';
    connectionStatus.style.color = '#27ae60';
  } catch (error) {
    isOnline = false;
    connectionStatus.textContent = '🔴 غير متصل';
    connectionStatus.style.color = '#e74c3c';
    console.error('خطأ في الاتصال:', error);
  }
}

// ================================================================
// 5. تحميل المنتجات من Firebase
// ================================================================
async function loadProducts() {
  if (!isOnline) {
    grid.innerHTML = '<p class="error-message">❌ لا يوجد اتصال بالإنترنت. يرجى التحقق من اتصالك.</p>';
    return;
  }

  grid.innerHTML = '<p class="loading-message">⏳ جاري تحميل المنتجات من السحابة...</p>';

  try {
    const snapshot = await db.collection('products').orderBy('createdAt', 'desc').get();
    products = [];
    snapshot.forEach(doc => {
      products.push({ id: doc.id, ...doc.data() });
    });
    renderProducts();
  } catch (error) {
    console.error('خطأ في تحميل المنتجات:', error);
    grid.innerHTML = '<p class="error-message">❌ فشل تحميل المنتجات. حاول تحديث الصفحة.</p>';
  }
}

// ================================================================
// 6. إضافة منتج جديد إلى Firebase
// ================================================================
async function addProductToFirebase(productData, imageFile, videoFile) {
  try {
    submitBtn.disabled = true;
    uploadProgress.style.display = 'block';
    uploadProgress.textContent = '⏳ جاري رفع الصورة...';

    // رفع الصورة إلى Firebase Storage
    const imageRef = storage.ref(`products/${Date.now()}_${imageFile.name}`);
    await imageRef.put(imageFile);
    const imageUrl = await imageRef.getDownloadURL();

    let videoUrl = '';
    if (videoFile) {
      uploadProgress.textContent = '⏳ جاري رفع الفيديو...';
      const videoRef = storage.ref(`products/${Date.now()}_${videoFile.name}`);
      await videoRef.put(videoFile);
      videoUrl = await videoRef.getDownloadURL();
    }

    uploadProgress.textContent = '⏳ جاري حفظ المنتج...';

    // حفظ المنتج في Firestore
    await db.collection('products').add({
      name: productData.name,
      category: productData.category,
      image: imageUrl,
      video: videoUrl,
      price: productData.price,
      discount: productData.discount,
      stock: productData.stock,
      desc: productData.desc,
      rating: 0,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });

    uploadProgress.style.display = 'none';
    submitBtn.disabled = false;
    alert('✅ تم إضافة المنتج بنجاح! سيظهر لجميع الزوار فوراً.');
    addForm.reset();
    formSection.classList.add('hidden');
    await loadProducts();
  } catch (error) {
    uploadProgress.style.display = 'none';
    submitBtn.disabled = false;
    console.error('خطأ في إضافة المنتج:', error);
    alert('❌ فشل إضافة المنتج: ' + error.message);
  }
}

// ================================================================
// 7. حذف منتج من Firebase
// ================================================================
async function deleteProductFromFirebase(productId) {
  try {
    await db.collection('products').doc(productId).delete();
    await loadProducts();
  } catch (error) {
    console.error('خطأ في حذف المنتج:', error);
    alert('❌ فشل حذف المنتج');
  }
}

// ================================================================
// 8. تحديث تقييم المنتج في Firebase
// ================================================================
async function updateRatingInFirebase(productId, rating) {
  try {
    await db.collection('products').doc(productId).update({ rating: rating });
  } catch (error) {
    console.error('خطأ في تحديث التقييم:', error);
  }
}

// ================================================================
// 9. عرض المنتجات
// ================================================================
function renderProducts() {
  const filtered = filterProducts();
  grid.innerHTML = '';

  if (!isOnline) {
    grid.innerHTML = '<p class="error-message">❌ لا يوجد اتصال بالإنترنت</p>';
    return;
  }

  if (filtered.length === 0) {
    grid.innerHTML = '<p class="loading-message">📭 لا توجد منتجات متاحة حالياً</p>';
    return;
  }

  filtered.forEach(p => {
    const card = document.createElement('div');
    card.className = 'product-card';

    const delBtn = document.createElement('button');
    delBtn.className = 'delete-btn';
    delBtn.textContent = '✕';
    delBtn.title = 'حذف المنتج';
    delBtn.onclick = () => {
      if (confirm('هل أنت متأكد من حذف هذا المنتج؟')) {
        deleteProductFromFirebase(p.id);
      }
    };

    let media = '';
    if (p.image) media += `<img src="${p.image}" alt="${p.name}" loading="lazy">`;
    if (p.video) media += `<video controls><source src="${p.video}" type="video/mp4"></video>`;

    let priceDisplay = `<span class="price" data-original-price="${p.price}">${currencySymbol}${p.price}</span>`;
    if (p.discount && p.discount > 0) {
      const discounted = p.price * (1 - p.discount / 100);
      priceDisplay = `
        <span class="old-price">${currencySymbol}${p.price}</span>
        <span class="price" data-original-price="${discounted.toFixed(2)}">${currencySymbol}${discounted.toFixed(2)}</span>
        <span style="color:var(--danger);font-size:0.8rem;"> -${p.discount}%</span>
      `;
    }

    let stockHtml = `<span class="stock ${p.stock <= 0 ? 'out' : ''}">${p.stock > 0 ? '✅ متوفر (' + p.stock + ')' : '❌ غير متوفر'}</span>`;

    let ratingHtml = `<div class="rating" data-id="${p.id}">`;
    for (let i = 1; i <= 5; i++) {
      const active = i <= (p.rating || 0) ? 'active' : '';
      ratingHtml += `<span class="star ${active}" data-value="${i}">★</span>`;
    }
    ratingHtml += '</div>';

    const descHtml = p.desc ? `<div class="desc">${p.desc}</div>` : '';

    const actions = `
      <div class="actions">
        <button class="add-to-cart" data-id="${p.id}">🛒 أضف للسلة</button>
        <button class="share-btn" data-id="${p.id}">📤 مشاركة</button>
        <button class="print-btn" data-id="${p.id}">🖨️ طباعة</button>
      </div>
    `;

    card.innerHTML = `
      ${media}
      <div class="info">
        <h3>${p.name} <span style="font-size:0.8rem;color:#888;">(${p.category || 'عام'})</span></h3>
        ${priceDisplay}
        ${stockHtml}
        ${ratingHtml}
        ${descHtml}
        ${actions}
      </div>
    `;
    card.prepend(delBtn);
    grid.appendChild(card);

    // أحداث التقييم
    card.querySelectorAll('.star').forEach(star => {
      star.addEventListener('click', function () {
        const id = this.closest('.rating').dataset.id;
        const val = parseInt(this.dataset.value);
        updateRatingInFirebase(id, val);
        const p = products.find(pr => pr.id === id);
        if (p) p.rating = val;
        renderProducts();
      });
    });

    // أحداث الأزرار
    card.querySelector('.add-to-cart').addEventListener('click', function () {
      addToCart(p.id);
    });
    card.querySelector('.share-btn').addEventListener('click', function () {
      shareProduct(p);
    });
    card.querySelector('.print-btn').addEventListener('click', function () {
      printProduct(p);
    });
  });
}

// ================================================================
// 10. البحث والتصفية
// ================================================================
function filterProducts() {
  const query = searchInput.value.toLowerCase().trim();
  const category = categoryFilter.value;
  return products.filter(p => {
    const matchName = p.name.toLowerCase().includes(query);
    const matchCategory = category === 'all' || p.category === category;
    return matchName && matchCategory;
  });
}

// ================================================================
// 11. عمليات المنتج
// ================================================================
function shareProduct(p) {
  if (!p) return;
  const text = `🛒 ${p.name}\n💰 ${currencySymbol}${p.price}\n📝 ${p.desc || ''}`;
  if (navigator.share) {
    navigator.share({ title: p.name, text: text, url: window.location.href });
  } else {
    navigator.clipboard.writeText(text + '\n' + window.location.href)
      .then(() => alert('✅ تم نسخ الرابط والمعلومات!'))
      .catch(() => alert('📤 شارك يدوياً: ' + text));
  }
}

function printProduct(p) {
  if (!p) return;
  const win = window.open('', '_blank');
  win.document.write(`
    <html>
    <head>
      <title>${p.name}</title>
      <style>
        body { font-family: sans-serif; padding: 20px; text-align: center; }
        img { max-width: 300px; height: auto; }
        .price { color: #e67e22; font-size: 24px; font-weight: bold; }
      </style>
    </head>
    <body>
      <h1>${p.name}</h1>
      ${p.image ? `<img src="${p.image}">` : ''}
      <p class="price">${currencySymbol}${p.price}</p>
      <p>${p.desc || ''}</p>
      <p>${p.category || ''}</p>
      <p>المخزون: ${p.stock}</p>
      <button onclick="window.print()">🖨️ طباعة</button>
      <script>window.onload = function() { setTimeout(() => window.print(), 500); }</script>
    </body>
    </html>
  `);
  win.document.close();
}

// ================================================================
// 12. سلة المشتريات (محلية)
// ================================================================
function addToCart(id) {
  const p = products.find(pr => pr.id === id);
  if (!p) return;
  if (p.stock <= 0) {
    alert('❌ هذا المنتج غير متوفر');
    return;
  }
  const existing = cart.find(item => item.id === id);
  if (existing) {
    if (existing.qty < p.stock) {
      existing.qty++;
    } else {
      alert('⚠️ الكمية المطلوبة تتجاوز المخزون');
      return;
    }
  } else {
    cart.push({ id: p.id, name: p.name, price: p.price, qty: 1, image: p.image });
  }
  saveCart();
  updateCartUI();
}

function removeFromCart(id) {
  cart = cart.filter(item => item.id !== id);
  saveCart();
  updateCartUI();
}

function changeQty(id, delta) {
  const item = cart.find(i => i.id === id);
  if (!item) return;
  const p = products.find(pr => pr.id === id);
  if (!p) return;
  if (delta > 0 && item.qty >= p.stock) {
    alert('⚠️ الكمية المطلوبة تتجاوز المخزون');
    return;
  }
  item.qty += delta;
  if (item.qty <= 0) {
    removeFromCart(id);
  } else {
    saveCart();
  }
  updateCartUI();
}

function saveCart() {
  localStorage.setItem('cart', JSON.stringify(cart));
}

function updateCartUI() {
  cartItemsDiv.innerHTML = '';
  if (cart.length === 0) {
    cartItemsDiv.innerHTML = '<p>السلة فارغة</p>';
  } else {
    cart.forEach(item => {
      const div = document.createElement('div');
      div.className = 'cart-item';
      div.innerHTML = `
        <span>${item.name} (${currencySymbol}${item.price})</span>
        <div class="qty-controls">
          <button onclick="changeQty('${item.id}', -1)">-</button>
          <span>${item.qty}</span>
          <button onclick="changeQty('${item.id}', 1)">+</button>
          <button onclick="removeFromCart('${item.id}')" style="background:var(--danger);color:white;border:none;border-radius:50%;width:28px;height:28px;cursor:pointer;">✕</button>
        </div>
      `;
      cartItemsDiv.appendChild(div);
    });
  }
  updateCartTotal();
  const totalItems = cart.reduce((sum, i) => sum + i.qty, 0);
  cartCountSpan.textContent = totalItems;
}

function updateCartTotal() {
  const total = cart.reduce((sum, i) => sum + i.price * i.qty, 0);
  cartTotalDiv.textContent = `المجموع: ${currencySymbol}${total.toFixed(2)}`;
}

// ================================================================
// 13. إدارة العملة
// ================================================================
function applyCurrency(symbol) {
  currencySymbol = symbol;
  localStorage.setItem('currencySymbol', symbol);
  renderProducts();
  updateCartUI();
}

// ================================================================
// 14. أحداث الواجهة
// ================================================================

// الوضع المظلم
if (localStorage.getItem('darkMode') === 'true') {
  document.body.classList.add('dark-mode');
  darkToggle.textContent = '☀️ وضع عادي';
}
darkToggle.addEventListener('click', () => {
  document.body.classList.toggle('dark-mode');
  const isDark = document.body.classList.contains('dark-mode');
  localStorage.setItem('darkMode', isDark);
  darkToggle.textContent = isDark ? '☀️ وضع عادي' : '🌙 وضع مظلم';
});

// العملة
applyCurrencyBtn.addEventListener('click', () => {
  applyCurrency(customCurrency.value.trim() || currencySelect.value);
});
currencySelect.addEventListener('change', () => {
  customCurrency.value = '';
  applyCurrency(currencySelect.value);
});
customCurrency.addEventListener('keyup', e => {
  if (e.key === 'Enter') applyCurrencyBtn.click();
});

// البحث والتصفية
clearFiltersBtn.addEventListener('click', () => {
  searchInput.value = '';
  categoryFilter.value = 'all';
  renderProducts();
});
searchInput.addEventListener('input', renderProducts);
categoryFilter.addEventListener('change', renderProducts);

// السلة
toggleCartBtn.addEventListener('click', () => cartSidebar.classList.add('open'));
closeCartBtn.addEventListener('click', () => cartSidebar.classList.remove('open'));
checkoutBtn.addEventListener('click', () => {
  if (cart.length === 0) {
    alert('السلة فارغة');
    return;
  }
  alert('✅ تم إتمام الشراء بنجاح! (تجريبي)');
  cart = [];
  saveCart();
  updateCartUI();
  cartSidebar.classList.remove('open');
});

// كلمة المرور وإضافة منتج
toggleFormBtn.addEventListener('click', () => {
  if (!formSection.classList.contains('hidden')) {
    formSection.classList.add('hidden');
    return;
  }
  if (!isOnline) {
    alert('❌ لا يمكن إضافة منتج بدون اتصال بالإنترنت');
    return;
  }
  pendingFormToggle = true;
  passwordModal.classList.remove('hidden');
  adminPasswordInput.value = '';
  passwordError.style.display = 'none';
  setTimeout(() => adminPasswordInput.focus(), 100);
});

confirmPasswordBtn.addEventListener('click', () => {
  if (adminPasswordInput.value === ADMIN_PASSWORD) {
    passwordModal.classList.add('hidden');
    passwordError.style.display = 'none';
    if (pendingFormToggle) {
      formSection.classList.remove('hidden');
      pendingFormToggle = false;
    }
  } else {
    passwordError.style.display = 'block';
    adminPasswordInput.value = '';
    adminPasswordInput.focus();
  }
});

cancelPasswordBtn.addEventListener('click', () => {
  passwordModal.classList.add('hidden');
  passwordError.style.display = 'none';
  pendingFormToggle = false;
});

passwordModal.addEventListener('click', (e) => {
  if (e.target === passwordModal) {
    passwordModal.classList.add('hidden');
    passwordError.style.display = 'none';
    pendingFormToggle = false;
  }
});

adminPasswordInput.addEventListener('keyup', (e) => {
  if (e.key === 'Enter') confirmPasswordBtn.click();
});

// تقديم نموذج الإضافة
addForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const name = document.getElementById('pName').value.trim();
  const category = document.getElementById('pCategory').value;
  const imageFile = document.getElementById('pImage').files[0];
  const videoFile = document.getElementById('pVideo').files[0];
  const price = parseFloat(document.getElementById('pPrice').value);
  const discount = parseFloat(document.getElementById('pDiscount').value) || 0;
  const stock = parseInt(document.getElementById('pStock').value) || 0;
  const desc = document.getElementById('pDesc').value.trim();

  if (!name || !imageFile || isNaN(price)) {
    alert('⚠️ يرجى ملء الحقول المطلوبة');
    return;
  }

  if (imageFile.size > 5 * 1024 * 1024) {
    alert('⚠️ حجم الصورة كبير جداً (الحد الأقصى 5 ميجابايت)');
    return;
  }
  if (videoFile && videoFile.size > 50 * 1024 * 1024) {
    alert('⚠️ حجم الفيديو كبير جداً (الحد الأقصى 50 ميجابايت)');
    return;
  }

  await addProductToFirebase(
    { name, category, price, discount, stock, desc },
    imageFile,
    videoFile
  );
});

// ================================================================
// 15. بدء التطبيق
// ================================================================
async function initApp() {
  applyCurrency(currencySymbol);
  updateCartUI();
  await checkConnection();
  if (isOnline) {
    await loadProducts();
  } else {
    grid.innerHTML = '<p class="error-message">❌ لا يوجد اتصال بالإنترنت. يرجى التحقق من اتصالك وتحديث الصفحة.</p>';
  }

  // تحديث تلقائي للمنتجات كل 30 ثانية
  setInterval(async () => {
    if (isOnline) {
      await loadProducts();
    }
  }, 30000);
}

initApp();