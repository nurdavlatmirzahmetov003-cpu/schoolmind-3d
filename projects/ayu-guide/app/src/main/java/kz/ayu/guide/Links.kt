package kz.ayu.guide

import android.app.Activity
import android.content.Intent
import android.content.ActivityNotFoundException
import android.net.Uri
import android.text.Editable
import android.text.TextWatcher
import android.widget.Toast

object Links {
    fun open(activity: Activity, url: String) {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
        try { activity.startActivity(intent) }
        catch (_: ActivityNotFoundException) { Toast.makeText(activity, "Сілтемені ашатын қолданба табылмады", Toast.LENGTH_SHORT).show() }
    }
}
class SimpleWatcher(private val changed: (String) -> Unit) : TextWatcher {
    override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
    override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) { changed(s.toString()) }
    override fun afterTextChanged(s: Editable?) {}
}
