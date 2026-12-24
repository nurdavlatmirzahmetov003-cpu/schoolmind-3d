package kz.ayu.guide

import android.app.Activity
import android.view.ViewGroup
import android.widget.LinearLayout
import androidx.recyclerview.widget.RecyclerView

class RowAdapter(private val activity: Activity, private var rows: List<Pair<String,String>>, private val onClick: (Int) -> Unit = {}) : RecyclerView.Adapter<RowAdapter.Holder>() {
    class Holder(val container: LinearLayout) : RecyclerView.ViewHolder(container)
    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): Holder {
        val layout = activity.column()
        layout.setPadding(activity.dp(15), activity.dp(14), activity.dp(15), activity.dp(14))
        layout.background = android.graphics.drawable.GradientDrawable().apply { setColor(activity.color(R.color.surface)); cornerRadius = activity.dp(22).toFloat(); setStroke(activity.dp(1), activity.color(R.color.border)) }
        layout.layoutParams = RecyclerView.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = activity.dp(10) }
        return Holder(layout)
    }
    override fun onBindViewHolder(holder: Holder, position: Int) {
        holder.container.removeAllViews(); holder.container.addText(rows[position].first, 18f, true); holder.container.addGap(5); holder.container.addText(rows[position].second, 14f, false, true)
        holder.container.setOnClickListener { onClick(holder.bindingAdapterPosition) }
    }
    override fun getItemCount() = rows.size
    fun update(newRows: List<Pair<String,String>>) { rows = newRows; notifyDataSetChanged() }
}
