package kz.sapar.travel;

import static org.junit.Assert.assertNotNull;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Context;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import com.google.android.material.button.MaterialButton;
import java.io.OutputStream;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class ReportCaptureTest {
  private final Instrumentation inst = InstrumentationRegistry.getInstrumentation();
  private final Context context = inst.getTargetContext();

  private <T extends Activity> T launch(Class<T> type, int place, String page) {
    Intent intent = new Intent(context, type).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    if (place > 0) intent.putExtra("place", place);
    if (page != null) intent.putExtra("page", page);
    return type.cast(inst.startActivitySync(intent));
  }

  private void shot(String name) throws Exception {
    inst.waitForIdleSync();
    Thread.sleep(1050);
    Bitmap bitmap = inst.getUiAutomation().takeScreenshot();
    assertNotNull(name, bitmap);
    ContentValues values = new ContentValues();
    values.put(MediaStore.Images.Media.DISPLAY_NAME, name + ".png");
    values.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
    values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/SaparReport");
    Uri uri = context.getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
    assertNotNull(name, uri);
    try (OutputStream out = context.getContentResolver().openOutputStream(uri)) {
      assertNotNull(out);
      bitmap.compress(Bitmap.CompressFormat.PNG, 100, out);
    }
    bitmap.recycle();
  }

  private void back() {
    inst.sendKeyDownUpSync(KeyEvent.KEYCODE_BACK);
    inst.waitForIdleSync();
  }

  private View findText(View node, String text) {
    if (node instanceof TextView && text.contentEquals(((TextView) node).getText())) return node;
    if (node instanceof ViewGroup) {
      ViewGroup group = (ViewGroup) node;
      for (int i = 0; i < group.getChildCount(); i++) {
        View found = findText(group.getChildAt(i), text);
        if (found != null) return found;
      }
    }
    return null;
  }

  @Test
  public void captureSixteenRealEmulatorScreens() throws Exception {
    WelcomeActivity welcome = launch(WelcomeActivity.class, 0, null);
    shot("01-welcome");
    inst.runOnMainSync(welcome::finish);

    PromoActivity promo = launch(PromoActivity.class, 0, null);
    shot("02-popular");
    inst.runOnMainSync(promo::finish);

    MainActivity main = launch(MainActivity.class, 0, null);
    shot("03-catalogue");
    inst.runOnMainSync(() -> { main.category = "Парктер"; main.filter(); });
    shot("04-category");
    inst.runOnMainSync(() -> { main.category = "Барлығы"; main.search.setText("Шарын"); });
    shot("05-search");
    inst.runOnMainSync(() -> { main.search.setText(""); main.filters(); });
    shot("06-filter-dialog");
    back();
    inst.runOnMainSync(() -> {
      View sort = findText(main.getWindow().getDecorView(), "Реттеу ↕");
      assertNotNull(sort);
      sort.performClick();
    });
    shot("07-sort-dialog");
    back();
    inst.runOnMainSync(main::finish);

    DetailActivity detail = launch(DetailActivity.class, 17, null);
    shot("08-detail");
    inst.runOnMainSync(() -> TravelExtras.checklist(detail, detail.place));
    shot("09-checklist");
    back();
    inst.runOnMainSync(() -> Reviews.dialog(new LinearLayout(detail), detail.place));
    shot("10-review-dialog");
    back();
    inst.runOnMainSync(detail::finish);

    Store.prefs(context).edit().putBoolean("fav_17", true).commit();
    MainActivity favorite = launch(MainActivity.class, 0, "Таңдаулы");
    shot("11-favorites");
    inst.runOnMainSync(() -> TravelExtras.passport(favorite));
    shot("12-passport");
    back();
    inst.runOnMainSync(favorite::finish);

    BookingActivity booking = launch(BookingActivity.class, 17, null);
    inst.runOnMainSync(() -> {
      booking.adults.setSelection(1);
      booking.children.setSelection(1);
      booking.name.setText("Сынақ Саяхатшы");
      booking.phone.setText("+7 701 123 45 67");
      booking.email.setText("sapar.test@example.com");
      booking.consent.setChecked(true);
    });
    shot("13-booking-form");
    inst.runOnMainSync(() -> booking.submit(Ui.button(booking, "Сақтау")));
    shot("14-booking-saved");
    inst.runOnMainSync(() -> booking.confirmation.dismiss());
    inst.runOnMainSync(booking::finish);

    MainActivity bookings = launch(MainActivity.class, 0, "Өтінімдер");
    shot("15-bookings-list");
    inst.runOnMainSync(() -> { bookings.page = "Көмек"; bookings.show(); });
    shot("16-assistant");
    inst.runOnMainSync(bookings::finish);
  }
}
