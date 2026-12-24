package kz.techmarket.app

import android.app.AlertDialog
import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.RadioButton
import android.widget.RadioGroup
import android.widget.RatingBar
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import com.google.android.material.button.MaterialButton
import com.google.android.material.card.MaterialCardView
import kotlin.math.abs
import kotlin.math.roundToInt

class MainActivity : AppCompatActivity() {
    private val red = Color.parseColor("#E31E24")
    private val yellow = Color.parseColor("#FFD43B")
    private val ink = Color.parseColor("#151922")
    private val muted = Color.parseColor("#667085")
    private val bg = Color.parseColor("#F4F6FA")
    private val line = Color.parseColor("#E5E7EB")

    private val categories = listOf("Барлығы", "Смартфон", "Ноутбук", "ТВ", "Аудио", "Ойын")
    private val products = mutableListOf<Product>()
    private val cart = linkedMapOf<Int, CartItem>()
    private val reviews = mutableMapOf<Int, MutableList<Review>>()
    private val orders = mutableListOf<Order>()

    private lateinit var root: LinearLayout
    private lateinit var content: FrameLayout
    private var screen = Screen.HOME
    private var selectedCategory = "Барлығы"
    private var selectedProductId = 1
    private var searchQuery = ""
    private var selectedPayment = PaymentType.CARD

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        seedCatalog()

        window.statusBarColor = bg
        window.navigationBarColor = Color.WHITE

        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(bg)
            layoutParams = ViewGroup.LayoutParams(match, match)
        }
        setContentView(root)
        render()
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        when (screen) {
            Screen.HOME -> super.onBackPressed()
            Screen.DETAIL -> {
                screen = Screen.HOME
                render()
            }
            Screen.CHECKOUT -> {
                screen = Screen.CART
                render()
            }
            else -> {
                screen = Screen.HOME
                render()
            }
        }
    }

    private fun render() {
        root.removeAllViews()
        root.addView(topBar())
        content = FrameLayout(this).apply {
            layoutParams = LinearLayout.LayoutParams(match, 0, 1f)
        }
        root.addView(content)
        root.addView(bottomNav())

        when (screen) {
            Screen.HOME -> showHome()
            Screen.DETAIL -> showDetail()
            Screen.CART -> showCart()
            Screen.CHECKOUT -> showCheckout()
            Screen.ORDERS -> showOrders()
        }
    }

    private fun topBar(): View {
        val bar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(18), dp(14), dp(18), dp(10))
            background = rounded(Color.WHITE, 0)
            elevation = dp(3).toFloat()
        }
        val logo = TextView(this).apply {
            text = "TM"
            gravity = Gravity.CENTER
            setTextColor(Color.WHITE)
            setTypeface(typeface, Typeface.BOLD)
            textSize = 18f
            background = rounded(red, 14)
            layoutParams = LinearLayout.LayoutParams(dp(48), dp(48))
        }
        val titleBlock = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(12), 0, 0, 0)
            layoutParams = LinearLayout.LayoutParams(0, wrap, 1f)
        }
        titleBlock.addView(text("TechMarket KZ", 22f, ink, Typeface.BOLD))
        titleBlock.addView(text("Техника дүкені", 13f, muted, Typeface.NORMAL))

        val cartBadge = TextView(this).apply {
            text = cart.values.sumOf { it.quantity }.toString()
            gravity = Gravity.CENTER
            setTextColor(ink)
            setTypeface(typeface, Typeface.BOLD)
            textSize = 14f
            background = rounded(yellow, 18)
            layoutParams = LinearLayout.LayoutParams(dp(36), dp(36))
            setOnClickListener {
                screen = Screen.CART
                render()
            }
        }

        bar.addView(logo)
        bar.addView(titleBlock)
        bar.addView(cartBadge)
        return bar
    }

    private fun bottomNav(): View {
        val nav = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            setPadding(dp(10), dp(8), dp(10), dp(10))
            background = rounded(Color.WHITE, 0)
            elevation = dp(8).toFloat()
        }
        nav.addView(navButton("Басты", screen == Screen.HOME || screen == Screen.DETAIL) {
            screen = Screen.HOME
            render()
        })
        nav.addView(navButton("Корзина", screen == Screen.CART || screen == Screen.CHECKOUT) {
            screen = Screen.CART
            render()
        })
        nav.addView(navButton("Тапсырыс", screen == Screen.ORDERS) {
            screen = Screen.ORDERS
            render()
        })
        return nav
    }

    private fun navButton(label: String, active: Boolean, action: () -> Unit): View {
        return MaterialButton(this).apply {
            text = label
            isAllCaps = false
            textSize = 14f
            setTextColor(if (active) Color.WHITE else muted)
            backgroundTintList = ColorStateList.valueOf(if (active) red else Color.TRANSPARENT)
            cornerRadius = dp(16)
            strokeWidth = if (active) 0 else dp(1)
            strokeColor = ColorStateList.valueOf(if (active) red else line)
            layoutParams = LinearLayout.LayoutParams(0, dp(48), 1f).withMargins(dp(4), 0, dp(4), 0)
            setOnClickListener { action() }
        }
    }

    private fun showHome() {
        val scroll = ScrollView(this)
        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(14), dp(16), dp(20))
        }
        scroll.addView(body)

        body.addView(promoBanner())
        val grid = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
        }
        val countLabel = text("", 13f, muted, Typeface.NORMAL)
        val refreshProducts = {
            countLabel.text = "${filteredProducts().size} тауар"
            fillProductsGrid(grid)
        }

        body.addView(searchBox(refreshProducts))
        body.addView(categoryRow())
        body.addView(sectionTitle("Техника каталогы", countLabel))
        body.addView(grid)
        refreshProducts()

        content.addView(scroll)
    }

    private fun promoBanner(): View {
        val banner = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(16), dp(16), dp(16), dp(16))
            background = rounded(red, 18)
            layoutParams = LinearLayout.LayoutParams(match, wrap).withMargins(0, 0, 0, dp(12))
        }
        val copy = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, wrap, 1f)
        }
        copy.addView(text("0-0-12 бөліп төлеу", 21f, Color.WHITE, Typeface.BOLD))
        copy.addView(text("Смартфон, ноутбук, ТВ және аксессуарлар", 13f, Color.WHITE, Typeface.NORMAL))
        val badge = TextView(this).apply {
            text = "-15%"
            gravity = Gravity.CENTER
            setTextColor(ink)
            setTypeface(typeface, Typeface.BOLD)
            textSize = 20f
            background = rounded(yellow, 18)
            layoutParams = LinearLayout.LayoutParams(dp(78), dp(54))
        }
        banner.addView(copy)
        banner.addView(badge)
        return banner
    }

    private fun searchBox(onChanged: () -> Unit): View {
        return EditText(this).apply {
            hint = "Тауар іздеу: iPhone, ноутбук, ТВ..."
            setSingleLine(true)
            setText(searchQuery)
            textSize = 15f
            setTextColor(ink)
            setHintTextColor(Color.parseColor("#98A2B3"))
            background = rounded(Color.WHITE, 16, line, 1)
            setPadding(dp(16), 0, dp(16), 0)
            layoutParams = LinearLayout.LayoutParams(match, dp(52)).withMargins(0, 0, 0, dp(12))
            addTextChangedListener(object : TextWatcher {
                override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
                override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit
                override fun afterTextChanged(s: Editable?) {
                    val next = s?.toString().orEmpty()
                    if (next != searchQuery) {
                        searchQuery = next
                        onChanged()
                    }
                }
            })
        }
    }

    private fun categoryRow(): View {
        val scroller = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            layoutParams = LinearLayout.LayoutParams(match, wrap).withMargins(0, 0, 0, dp(12))
        }
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
        }
        categories.forEach { category ->
            row.addView(chip(category, category == selectedCategory) {
                selectedCategory = category
                render()
            })
        }
        scroller.addView(row)
        return scroller
    }

    private fun chip(label: String, active: Boolean, action: () -> Unit): View {
        return MaterialButton(this).apply {
            text = label
            isAllCaps = false
            textSize = 14f
            setTextColor(if (active) Color.WHITE else ink)
            backgroundTintList = ColorStateList.valueOf(if (active) red else Color.WHITE)
            strokeColor = ColorStateList.valueOf(if (active) red else line)
            strokeWidth = dp(1)
            cornerRadius = dp(18)
            minWidth = dp(88)
            layoutParams = LinearLayout.LayoutParams(wrap, dp(44)).withMargins(0, 0, dp(8), 0)
            setOnClickListener { action() }
        }
    }

    private fun sectionTitle(title: String, countLabel: TextView): View {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(match, wrap).withMargins(0, dp(4), 0, dp(10))
        }
        row.addView(text(title, 19f, ink, Typeface.BOLD).apply {
            layoutParams = LinearLayout.LayoutParams(0, wrap, 1f)
        })
        row.addView(countLabel)
        return row
    }

    private fun fillProductsGrid(grid: LinearLayout) {
        grid.removeAllViews()
        filteredProducts().chunked(2).forEach { pair ->
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                layoutParams = LinearLayout.LayoutParams(match, wrap)
            }
            pair.forEach { product ->
                row.addView(productCard(product))
            }
            if (pair.size == 1) {
                row.addView(View(this).apply {
                    layoutParams = LinearLayout.LayoutParams(0, 1, 1f).withMargins(dp(6), 0, 0, 0)
                })
            }
            grid.addView(row)
        }
        if (grid.childCount == 0) {
            grid.addView(emptyState("Тауар табылмады", "Іздеу сөзін өзгертіп көріңіз."))
        }
    }

    private fun productCard(product: Product): View {
        val card = MaterialCardView(this).apply {
            radius = dp(8).toFloat()
            cardElevation = dp(1).toFloat()
            strokeWidth = dp(1)
            strokeColor = line
            setCardBackgroundColor(Color.WHITE)
            layoutParams = LinearLayout.LayoutParams(0, wrap, 1f).withMargins(dp(3), 0, dp(3), dp(8))
            setOnClickListener {
                selectedProductId = product.id
                screen = Screen.DETAIL
                render()
            }
        }
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(10), dp(10), dp(10), dp(10))
        }
        box.addView(ProductVisualView(this, product.kind, product.color).apply {
            layoutParams = LinearLayout.LayoutParams(match, dp(112))
            background = rounded(Color.parseColor("#F8FAFC"), 8)
        })
        box.addView(text(product.name, 15f, ink, Typeface.BOLD).apply {
            setPadding(0, dp(8), 0, 0)
            maxLines = 2
        })
        box.addView(text(product.feature, 12f, muted, Typeface.NORMAL).apply {
            maxLines = 2
        })
        box.addView(text("★ ${"%.1f".format(product.rating)}  (${product.reviewCount})", 12f, Color.parseColor("#F59E0B"), Typeface.BOLD))
        box.addView(text(money(product.price), 17f, red, Typeface.BOLD).apply {
            setPadding(0, dp(4), 0, dp(4))
        })
        box.addView(primaryButton("Корзинаға", height = 42) {
            addToCart(product)
        })
        card.addView(box)
        return card
    }

    private fun showDetail() {
        val product = products.first { it.id == selectedProductId }
        val scroll = ScrollView(this)
        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(14), dp(16), dp(24))
        }
        scroll.addView(body)

        body.addView(ProductVisualView(this, product.kind, product.color).apply {
            layoutParams = LinearLayout.LayoutParams(match, dp(210)).withMargins(0, 0, 0, dp(12))
            background = rounded(Color.WHITE, 12, line, 1)
        })
        body.addView(text(product.name, 25f, ink, Typeface.BOLD))
        body.addView(text("${product.brand} • ${product.category}", 14f, muted, Typeface.NORMAL).withBottom(dp(6)))
        body.addView(text("★ ${"%.1f".format(product.rating)}  •  ${product.reviewCount} отзыв", 14f, Color.parseColor("#F59E0B"), Typeface.BOLD))
        body.addView(text(money(product.price), 28f, red, Typeface.BOLD).withBottom(dp(10)))
        body.addView(infoPanel(product))

        val actions = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(match, wrap).withMargins(0, dp(12), 0, dp(12))
        }
        actions.addView(primaryButton("Корзинаға", 52) { addToCart(product) }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dp(52), 1f).withMargins(0, 0, dp(6), 0)
        })
        actions.addView(outlineButton("Сатып алу", 52) {
            addToCart(product)
            screen = Screen.CHECKOUT
            render()
        }.apply {
            layoutParams = LinearLayout.LayoutParams(0, dp(52), 1f).withMargins(dp(6), 0, 0, 0)
        })
        body.addView(actions)
        body.addView(reviewsPanel(product))
        content.addView(scroll)
    }

    private fun infoPanel(product: Product): View {
        val panel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(14), dp(14), dp(14))
            background = rounded(Color.WHITE, 8, line, 1)
        }
        panel.addView(text("Артықшылықтары", 16f, ink, Typeface.BOLD))
        panel.addView(text("• ${product.feature}", 14f, ink, Typeface.NORMAL))
        panel.addView(text("• Қоймада бар: ${product.stock} дана", 14f, ink, Typeface.NORMAL))
        panel.addView(text("• Астана, Алматы, Шымкентке жеткізу мүмкін", 14f, ink, Typeface.NORMAL))
        panel.addView(text("• Төлем: банк картасы немесе онлайн QR", 14f, ink, Typeface.NORMAL))
        return panel
    }

    private fun reviewsPanel(product: Product): View {
        val panel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(14), dp(14), dp(14))
            background = rounded(Color.WHITE, 8, line, 1)
        }
        panel.addView(text("Отзыв қалдыру", 18f, ink, Typeface.BOLD))
        val ratingBar = RatingBar(this).apply {
            numStars = 5
            stepSize = 1f
            rating = 5f
            layoutParams = LinearLayout.LayoutParams(wrap, wrap)
        }
        val input = EditText(this).apply {
            hint = "Тауар туралы пікіріңіз..."
            minLines = 2
            textSize = 14f
            setTextColor(ink)
            setHintTextColor(Color.parseColor("#98A2B3"))
            background = rounded(Color.parseColor("#F8FAFC"), 8, line, 1)
            setPadding(dp(12), dp(8), dp(12), dp(8))
            layoutParams = LinearLayout.LayoutParams(match, wrap).withMargins(0, dp(8), 0, dp(8))
        }
        panel.addView(ratingBar)
        panel.addView(input)
        panel.addView(primaryButton("Отзыв жіберу", 46) {
            val body = input.text.toString().trim()
            if (body.length < 3) {
                toast("Пікір мәтінін жазыңыз")
                return@primaryButton
            }
            val list = reviews.getOrPut(product.id) { mutableListOf() }
            list.add(0, Review("Сатып алушы", body, ratingBar.rating.roundToInt()))
            product.reviewCount = list.size
            product.rating = list.map { it.rating }.average()
            toast("Отзыв қосылды")
            render()
        })
        panel.addView(text("Соңғы отзывтар", 16f, ink, Typeface.BOLD).withTop(dp(14)))
        reviews[product.id].orEmpty().take(4).forEach { review ->
            panel.addView(reviewView(review))
        }
        return panel
    }

    private fun reviewView(review: Review): View {
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, dp(10), 0, dp(10))
        }
        box.addView(text("${review.name}  ${"★".repeat(review.rating)}", 14f, ink, Typeface.BOLD))
        box.addView(text(review.text, 14f, muted, Typeface.NORMAL))
        return box
    }

    private fun showCart() {
        val scroll = ScrollView(this)
        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(14), dp(16), dp(24))
        }
        scroll.addView(body)
        body.addView(text("Корзина", 26f, ink, Typeface.BOLD).withBottom(dp(12)))

        if (cart.isEmpty()) {
            body.addView(emptyState("Корзина бос", "Каталогтан ұнаған техниканы қосыңыз."))
            body.addView(primaryButton("Каталогқа өту", 52) {
                screen = Screen.HOME
                render()
            }.withTop(dp(12)))
            content.addView(scroll)
            return
        }

        cart.values.forEach { item ->
            body.addView(cartItemView(item))
        }
        body.addView(totalPanel())
        body.addView(primaryButton("Төлемге өту", 54) {
            screen = Screen.CHECKOUT
            render()
        }.withTop(dp(12)))
        content.addView(scroll)
    }

    private fun cartItemView(item: CartItem): View {
        val card = MaterialCardView(this).apply {
            radius = dp(8).toFloat()
            cardElevation = dp(1).toFloat()
            strokeWidth = dp(1)
            strokeColor = line
            setCardBackgroundColor(Color.WHITE)
            layoutParams = LinearLayout.LayoutParams(match, wrap).withMargins(0, 0, 0, dp(10))
        }
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(10), dp(10), dp(10), dp(10))
        }
        row.addView(ProductVisualView(this, item.product.kind, item.product.color).apply {
            layoutParams = LinearLayout.LayoutParams(dp(82), dp(82))
            background = rounded(Color.parseColor("#F8FAFC"), 8)
        })
        val copy = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(12), 0, 0, 0)
            layoutParams = LinearLayout.LayoutParams(0, wrap, 1f)
        }
        copy.addView(text(item.product.name, 15f, ink, Typeface.BOLD))
        copy.addView(text(money(item.product.price), 15f, red, Typeface.BOLD))
        val controls = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        controls.addView(tinyButton("-") { changeQty(item.product.id, -1) })
        controls.addView(text(item.quantity.toString(), 16f, ink, Typeface.BOLD).apply {
            gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(dp(42), dp(36))
        })
        controls.addView(tinyButton("+") { changeQty(item.product.id, 1) })
        copy.addView(controls)
        row.addView(copy)
        card.addView(row)
        return card
    }

    private fun totalPanel(): View {
        val panel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(14), dp(14), dp(14))
            background = rounded(Color.WHITE, 8, line, 1)
        }
        panel.addView(summaryLine("Тауар саны", "${cart.values.sumOf { it.quantity }} дана"))
        panel.addView(summaryLine("Жеткізу", "Тегін"))
        panel.addView(summaryLine("Барлығы", money(cartTotal()), true))
        return panel
    }

    private fun showCheckout() {
        if (cart.isEmpty()) {
            screen = Screen.CART
            render()
            return
        }
        val scroll = ScrollView(this)
        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(14), dp(16), dp(24))
        }
        scroll.addView(body)
        body.addView(text("Төлем", 26f, ink, Typeface.BOLD).withBottom(dp(8)))
        body.addView(totalPanel())

        val paymentBox = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(14), dp(14), dp(14))
            background = rounded(Color.WHITE, 8, line, 1)
            layoutParams = LinearLayout.LayoutParams(match, wrap).withMargins(0, dp(12), 0, 0)
        }
        paymentBox.addView(text("Төлем тәсілі", 18f, ink, Typeface.BOLD))
        val methods = RadioGroup(this).apply {
            orientation = RadioGroup.VERTICAL
            addView(radio("Банк картасымен төлеу", PaymentType.CARD))
            addView(radio("Онлайн QR арқылы төлеу", PaymentType.QR))
        }
        paymentBox.addView(methods)
        val dynamic = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
        }
        paymentBox.addView(dynamic)
        body.addView(paymentBox)

        fun renderPaymentForm() {
            dynamic.removeAllViews()
            if (selectedPayment == PaymentType.CARD) {
                dynamic.addView(input("Карта нөмірі", "4400 1234 5678 9010", InputType.TYPE_CLASS_NUMBER))
                dynamic.addView(input("Мерзімі", "12/28", InputType.TYPE_CLASS_TEXT))
                dynamic.addView(input("CVV", "123", InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_VARIATION_PASSWORD))
            } else {
                dynamic.addView(QrPatternView(this, cartTotal()).apply {
                    layoutParams = LinearLayout.LayoutParams(dp(180), dp(180)).withMargins(0, dp(8), 0, dp(8))
                })
                dynamic.addView(text("Камерамен сканерлеп төлеу режимі. Бұл демо нұсқада QR төлем имитацияланады.", 14f, muted, Typeface.NORMAL))
            }
        }
        methods.setOnCheckedChangeListener { _, checkedId ->
            selectedPayment = if (checkedId == PaymentType.CARD.id) PaymentType.CARD else PaymentType.QR
            renderPaymentForm()
        }
        methods.check(selectedPayment.id)
        renderPaymentForm()

        body.addView(primaryButton("Төлемді растау", 54) {
            completeOrder()
        }.withTop(dp(14)))
        content.addView(scroll)
    }

    private fun radio(label: String, type: PaymentType): RadioButton {
        return RadioButton(this).apply {
            id = type.id
            text = label
            textSize = 15f
            setTextColor(ink)
            buttonTintList = ColorStateList.valueOf(red)
            setPadding(0, dp(4), 0, dp(4))
        }
    }

    private fun input(label: String, hintText: String, kind: Int): View {
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(match, wrap).withMargins(0, dp(8), 0, 0)
        }
        box.addView(text(label, 13f, muted, Typeface.BOLD))
        box.addView(EditText(this).apply {
            hint = hintText
            inputType = kind
            textSize = 15f
            setTextColor(ink)
            setHintTextColor(Color.parseColor("#98A2B3"))
            background = rounded(Color.parseColor("#F8FAFC"), 8, line, 1)
            setPadding(dp(12), 0, dp(12), 0)
            layoutParams = LinearLayout.LayoutParams(match, dp(48))
        })
        return box
    }

    private fun showOrders() {
        val scroll = ScrollView(this)
        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(14), dp(16), dp(24))
        }
        scroll.addView(body)
        body.addView(text("Тапсырыстар", 26f, ink, Typeface.BOLD).withBottom(dp(12)))
        if (orders.isEmpty()) {
            body.addView(emptyState("Әзірге тапсырыс жоқ", "Төлем растағаннан кейін тарих осында шығады."))
        } else {
            orders.forEach { order ->
                body.addView(orderCard(order))
            }
        }
        content.addView(scroll)
    }

    private fun orderCard(order: Order): View {
        val card = MaterialCardView(this).apply {
            radius = dp(8).toFloat()
            cardElevation = dp(1).toFloat()
            strokeWidth = dp(1)
            strokeColor = line
            setCardBackgroundColor(Color.WHITE)
            layoutParams = LinearLayout.LayoutParams(match, wrap).withMargins(0, 0, 0, dp(10))
        }
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(14), dp(14), dp(14))
        }
        box.addView(text("Тапсырыс #${order.id}", 18f, ink, Typeface.BOLD))
        box.addView(text(order.items, 14f, muted, Typeface.NORMAL))
        box.addView(text("${order.paymentLabel} • ${money(order.total)}", 15f, red, Typeface.BOLD).withTop(dp(4)))
        box.addView(text("Статус: қабылданды, жеткізуге дайындалып жатыр", 14f, Color.parseColor("#059669"), Typeface.BOLD))
        card.addView(box)
        return card
    }

    private fun completeOrder() {
        val order = Order(
            id = 1000 + orders.size + 1,
            total = cartTotal(),
            paymentLabel = if (selectedPayment == PaymentType.CARD) "Карта" else "QR",
            items = cart.values.joinToString { "${it.product.name} x${it.quantity}" }
        )
        orders.add(0, order)
        cart.clear()
        AlertDialog.Builder(this)
            .setTitle("Төлем қабылданды")
            .setMessage("Тапсырыс #${order.id} сәтті рәсімделді.")
            .setPositiveButton("Тапсырысты көру") { _, _ ->
                screen = Screen.ORDERS
                render()
            }
            .show()
    }

    private fun filteredProducts(): List<Product> {
        val query = searchQuery.trim().lowercase()
        return products.filter { product ->
            val categoryOk = selectedCategory == "Барлығы" || product.category == selectedCategory
            val queryOk = query.isBlank() ||
                product.name.lowercase().contains(query) ||
                product.brand.lowercase().contains(query) ||
                product.feature.lowercase().contains(query)
            categoryOk && queryOk
        }
    }

    private fun addToCart(product: Product) {
        val item = cart[product.id]
        if (item == null) {
            cart[product.id] = CartItem(product, 1)
        } else {
            item.quantity += 1
        }
        toast("${product.name} корзинаға қосылды")
        render()
    }

    private fun changeQty(productId: Int, delta: Int) {
        val item = cart[productId] ?: return
        item.quantity += delta
        if (item.quantity <= 0) {
            cart.remove(productId)
        }
        render()
    }

    private fun cartTotal(): Int = cart.values.sumOf { it.product.price * it.quantity }

    private fun summaryLine(left: String, right: String, strong: Boolean = false): View {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(4), 0, dp(4))
        }
        row.addView(text(left, if (strong) 18f else 15f, ink, if (strong) Typeface.BOLD else Typeface.NORMAL).apply {
            layoutParams = LinearLayout.LayoutParams(0, wrap, 1f)
        })
        row.addView(text(right, if (strong) 20f else 15f, if (strong) red else ink, Typeface.BOLD))
        return row
    }

    private fun primaryButton(label: String, height: Int = 48, action: () -> Unit): MaterialButton {
        return MaterialButton(this).apply {
            text = label
            isAllCaps = false
            textSize = 15f
            setTypeface(typeface, Typeface.BOLD)
            setTextColor(Color.WHITE)
            backgroundTintList = ColorStateList.valueOf(red)
            cornerRadius = dp(8)
            layoutParams = LinearLayout.LayoutParams(match, dp(height))
            setOnClickListener { action() }
        }
    }

    private fun outlineButton(label: String, height: Int = 48, action: () -> Unit): MaterialButton {
        return MaterialButton(this).apply {
            text = label
            isAllCaps = false
            textSize = 15f
            setTypeface(typeface, Typeface.BOLD)
            setTextColor(red)
            backgroundTintList = ColorStateList.valueOf(Color.WHITE)
            strokeColor = ColorStateList.valueOf(red)
            strokeWidth = dp(1)
            cornerRadius = dp(8)
            layoutParams = LinearLayout.LayoutParams(match, dp(height))
            setOnClickListener { action() }
        }
    }

    private fun tinyButton(label: String, action: () -> Unit): Button {
        return Button(this).apply {
            text = label
            textSize = 18f
            setTextColor(ink)
            background = rounded(Color.parseColor("#F2F4F7"), 12)
            layoutParams = LinearLayout.LayoutParams(dp(36), dp(36))
            setOnClickListener { action() }
        }
    }

    private fun emptyState(title: String, subtitle: String): View {
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(20), dp(42), dp(20), dp(42))
            background = rounded(Color.WHITE, 8, line, 1)
            layoutParams = LinearLayout.LayoutParams(match, wrap)
        }
        box.addView(text(title, 20f, ink, Typeface.BOLD))
        box.addView(text(subtitle, 14f, muted, Typeface.NORMAL))
        return box
    }

    private fun text(value: String, size: Float, color: Int, style: Int): TextView {
        return TextView(this).apply {
            text = value
            textSize = size
            setTextColor(color)
            setTypeface(typeface, style)
            includeFontPadding = true
            setLineSpacing(0f, 1.08f)
        }
    }

    private fun money(amount: Int): String = "%,d ₸".format(amount).replace(",", " ")

    private fun rounded(color: Int, radius: Int, strokeColor: Int? = null, strokeWidth: Int = 0): GradientDrawable {
        return GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            setColor(color)
            cornerRadius = dp(radius).toFloat()
            if (strokeColor != null) setStroke(dp(strokeWidth), strokeColor)
        }
    }

    private fun View.withTop(value: Int): View {
        val params = layoutParams as? ViewGroup.MarginLayoutParams
            ?: ViewGroup.MarginLayoutParams(match, wrap)
        params.topMargin = value
        layoutParams = params
        return this
    }

    private fun View.withBottom(value: Int): View {
        val params = layoutParams as? ViewGroup.MarginLayoutParams
            ?: ViewGroup.MarginLayoutParams(match, wrap)
        params.bottomMargin = value
        layoutParams = params
        return this
    }

    private fun LinearLayout.LayoutParams.withMargins(left: Int, top: Int, right: Int, bottom: Int): LinearLayout.LayoutParams {
        setMargins(left, top, right, bottom)
        return this
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).roundToInt()

    private fun toast(message: String) = Toast.makeText(this, message, Toast.LENGTH_SHORT).show()

    private fun seedCatalog() {
        products.addAll(
            listOf(
                Product(1, "iPhone 16 Pro 256GB", "Apple", "Смартфон", 699990, 4.8, 2, 14, "A18 Pro, 48 MP камера, Titanium", ProductKind.PHONE, Color.parseColor("#475569")),
                Product(2, "Samsung Galaxy S25 Ultra", "Samsung", "Смартфон", 639990, 4.7, 2, 9, "200 MP камера, S Pen, AMOLED 120Hz", ProductKind.PHONE, Color.parseColor("#2563EB")),
                Product(3, "MacBook Air 13 M4", "Apple", "Ноутбук", 589990, 4.9, 2, 7, "16GB RAM, 512GB SSD, жеңіл корпус", ProductKind.LAPTOP, Color.parseColor("#64748B")),
                Product(4, "Lenovo Legion Slim 5", "Lenovo", "Ноутбук", 729990, 4.6, 2, 5, "RTX графика, 165Hz дисплей", ProductKind.LAPTOP, Color.parseColor("#DC2626")),
                Product(5, "Samsung QLED 55 Smart TV", "Samsung", "ТВ", 399990, 4.8, 2, 11, "4K QLED, Smart Hub, HDR10+", ProductKind.TV, Color.parseColor("#111827")),
                Product(6, "LG OLED C4 65", "LG", "ТВ", 899990, 4.9, 2, 4, "OLED evo, Dolby Vision, 120Hz", ProductKind.TV, Color.parseColor("#7C3AED")),
                Product(7, "Sony WH-1000XM6", "Sony", "Аудио", 199990, 4.7, 2, 18, "Noise cancelling, 30 сағат батарея", ProductKind.HEADPHONES, Color.parseColor("#0F766E")),
                Product(8, "PlayStation 5 Slim", "Sony", "Ойын", 339990, 4.8, 2, 6, "1TB SSD, DualSense, 4K gaming", ProductKind.CONSOLE, Color.parseColor("#1D4ED8"))
            )
        )
        reviews[1] = mutableListOf(
            Review("Айбек", "Камерасы мықты, жеткізу тез келді.", 5),
            Review("Мадина", "Бағасы жоғары, бірақ сапасы жақсы.", 4)
        )
        reviews[2] = mutableListOf(
            Review("Ерлан", "Экран өте анық, стилус ыңғайлы.", 5),
            Review("Дина", "Батареясы бір күнге жетеді.", 4)
        )
        reviews[3] = mutableListOf(
            Review("Нұрсұлтан", "Оқу мен жұмысқа тамаша ноутбук.", 5),
            Review("Аружан", "Жеңіл, дыбысы таза.", 5)
        )
        products.drop(3).forEach { product ->
            reviews[product.id] = mutableListOf(
                Review("Сатып алушы", "Сипаттамасына сай, ұсынамын.", 5),
                Review("Tech fan", "Қаптамасы жақсы, бәрі жұмыс істейді.", 4)
            )
        }
    }

    private companion object {
        const val match = ViewGroup.LayoutParams.MATCH_PARENT
        const val wrap = ViewGroup.LayoutParams.WRAP_CONTENT
    }
}

private enum class Screen {
    HOME, DETAIL, CART, CHECKOUT, ORDERS
}

private enum class ProductKind {
    PHONE, LAPTOP, TV, HEADPHONES, CONSOLE
}

private enum class PaymentType(val id: Int) {
    CARD(101), QR(102)
}

private data class Product(
    val id: Int,
    val name: String,
    val brand: String,
    val category: String,
    val price: Int,
    var rating: Double,
    var reviewCount: Int,
    val stock: Int,
    val feature: String,
    val kind: ProductKind,
    val color: Int
)

private data class Review(
    val name: String,
    val text: String,
    val rating: Int
)

private data class CartItem(
    val product: Product,
    var quantity: Int
)

private data class Order(
    val id: Int,
    val total: Int,
    val paymentLabel: String,
    val items: String
)

private class ProductVisualView(
    context: Context,
    private val kind: ProductKind,
    private val accent: Int
) : View(context) {
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val rect = RectF()

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat()
        val h = height.toFloat()
        paint.style = Paint.Style.FILL
        paint.color = Color.WHITE
        canvas.drawRoundRect(RectF(0f, 0f, w, h), 18f, 18f, paint)

        when (kind) {
            ProductKind.PHONE -> drawPhone(canvas, w, h)
            ProductKind.LAPTOP -> drawLaptop(canvas, w, h)
            ProductKind.TV -> drawTv(canvas, w, h)
            ProductKind.HEADPHONES -> drawHeadphones(canvas, w, h)
            ProductKind.CONSOLE -> drawConsole(canvas, w, h)
        }
    }

    private fun drawPhone(canvas: Canvas, w: Float, h: Float) {
        rect.set(w * 0.34f, h * 0.14f, w * 0.66f, h * 0.9f)
        paint.color = accent
        canvas.drawRoundRect(rect, 28f, 28f, paint)
        rect.inset(8f, 10f)
        paint.color = Color.parseColor("#E0F2FE")
        canvas.drawRoundRect(rect, 22f, 22f, paint)
        paint.color = Color.WHITE
        canvas.drawCircle(w * 0.5f, h * 0.2f, 4f, paint)
    }

    private fun drawLaptop(canvas: Canvas, w: Float, h: Float) {
        rect.set(w * 0.18f, h * 0.18f, w * 0.82f, h * 0.68f)
        paint.color = accent
        canvas.drawRoundRect(rect, 14f, 14f, paint)
        rect.inset(8f, 8f)
        paint.color = Color.parseColor("#DBEAFE")
        canvas.drawRoundRect(rect, 8f, 8f, paint)
        paint.color = Color.parseColor("#CBD5E1")
        canvas.drawRoundRect(RectF(w * 0.12f, h * 0.72f, w * 0.88f, h * 0.82f), 12f, 12f, paint)
    }

    private fun drawTv(canvas: Canvas, w: Float, h: Float) {
        rect.set(w * 0.13f, h * 0.2f, w * 0.87f, h * 0.68f)
        paint.color = accent
        canvas.drawRoundRect(rect, 12f, 12f, paint)
        rect.inset(10f, 10f)
        paint.color = Color.parseColor("#FDE68A")
        canvas.drawRoundRect(rect, 8f, 8f, paint)
        paint.color = Color.parseColor("#94A3B8")
        canvas.drawRect(w * 0.48f, h * 0.68f, w * 0.52f, h * 0.82f, paint)
        canvas.drawRoundRect(RectF(w * 0.34f, h * 0.82f, w * 0.66f, h * 0.88f), 8f, 8f, paint)
    }

    private fun drawHeadphones(canvas: Canvas, w: Float, h: Float) {
        paint.style = Paint.Style.STROKE
        paint.strokeWidth = 12f
        paint.strokeCap = Paint.Cap.ROUND
        paint.color = accent
        canvas.drawArc(RectF(w * 0.25f, h * 0.18f, w * 0.75f, h * 0.82f), 200f, 140f, false, paint)
        paint.style = Paint.Style.FILL
        canvas.drawRoundRect(RectF(w * 0.2f, h * 0.5f, w * 0.36f, h * 0.82f), 16f, 16f, paint)
        canvas.drawRoundRect(RectF(w * 0.64f, h * 0.5f, w * 0.8f, h * 0.82f), 16f, 16f, paint)
    }

    private fun drawConsole(canvas: Canvas, w: Float, h: Float) {
        paint.color = accent
        canvas.drawRoundRect(RectF(w * 0.22f, h * 0.28f, w * 0.78f, h * 0.72f), 24f, 24f, paint)
        paint.color = Color.WHITE
        canvas.drawCircle(w * 0.36f, h * 0.5f, 10f, paint)
        canvas.drawRect(w * 0.34f, h * 0.48f, w * 0.38f, h * 0.52f, paint)
        canvas.drawCircle(w * 0.64f, h * 0.46f, 6f, paint)
        canvas.drawCircle(w * 0.7f, h * 0.56f, 6f, paint)
    }
}

private class QrPatternView(context: Context, private val seed: Int) : View(context) {
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val size = width.coerceAtMost(height).toFloat()
        paint.color = Color.WHITE
        canvas.drawRoundRect(RectF(0f, 0f, size, size), 18f, 18f, paint)
        val cells = 21
        val gap = size / cells
        paint.color = Color.parseColor("#151922")
        for (y in 0 until cells) {
            for (x in 0 until cells) {
                val finder = (x < 6 && y < 6) || (x > 14 && y < 6) || (x < 6 && y > 14)
                val filled = finder || abs((x * 31 + y * 17 + seed) % 7) < 3
                if (filled) {
                    canvas.drawRect(x * gap + 3f, y * gap + 3f, (x + 1) * gap - 3f, (y + 1) * gap - 3f, paint)
                }
            }
        }
    }
}
