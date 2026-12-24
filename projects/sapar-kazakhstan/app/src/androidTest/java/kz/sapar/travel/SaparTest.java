package kz.sapar.travel;

import static org.junit.Assert.*;

import android.app.*;
import android.content.*;
import android.graphics.BitmapFactory;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.util.*;
import org.json.*;
import org.junit.*;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class SaparTest {
  final Instrumentation inst = InstrumentationRegistry.getInstrumentation();
  final Context context = inst.getTargetContext();

  @Before
  public void clean() {
    Store.prefs(context).edit().clear().commit();
  }

  @After
  public void cleanup() {
    Store.prefs(context).edit().clear().commit();
  }

  @Test
  public void catalogueHas32UniquePhotographedPlacesAnd8PerCategory() throws Exception {
    Map<String, Integer> counts = new HashMap<>();
    Set<Integer> ids = new HashSet<>();
    JSONArray credits = new JSONArray(Store.asset(context, "photo_credits.json"));
    Set<Integer> creditIds = new HashSet<>();
    for (int i = 0; i < credits.length(); i++) creditIds.add(credits.getJSONObject(i).getInt("id"));
    assertEquals(32, Store.places(context).size());
    for (Place p : Store.places(context)) {
      assertTrue(ids.add(p.id));
      counts.put(p.category, counts.getOrDefault(p.category, 0) + 1);
      assertTrue(p.price > 0);
      assertEquals(p.days, p.itinerary.size());
      assertTrue(creditIds.contains(p.id));
      try (java.io.InputStream in = context.getAssets().open(p.photo)) {
        assertNotNull(BitmapFactory.decodeStream(in));
      }
    }
    assertEquals(4, counts.size());
    for (int n : counts.values()) assertEquals(8, n);
  }

  @Test
  public void estimateAccountsForAdultsAndChildren() {
    Place p = Store.find(context, 1);
    assertEquals(65000, Store.total(p, 1, 0));
    assertEquals(169000, Store.total(p, 2, 1));
    assertEquals(520000, Store.total(p, 5, 5));
  }

  @Test
  public void favoritePersistsAndToggles() {
    assertFalse(Store.favorite(context, 5));
    Store.toggle(context, 5);
    assertTrue(Store.favorite(context, 5));
    Store.toggle(context, 5);
    assertFalse(Store.favorite(context, 5));
  }

  @Test
  public void bookingPersistsAndCancelsOnlyMatchingReservation() throws Exception {
    JSONObject a = new JSONObject().put("id", "A").put("status", "Жергілікті өтінім"),
        b = new JSONObject().put("id", "B").put("status", "Жергілікті өтінім");
    Store.save(context, a);
    Store.save(context, b);
    assertEquals(2, Store.bookings(context).length());
    Store.cancel(context, "A");
    assertEquals("Бас тартылды", Store.bookings(context).getJSONObject(0).getString("status"));
    assertEquals("Жергілікті өтінім", Store.bookings(context).getJSONObject(1).getString("status"));
  }

  @Test
  public void searchCategoryBudgetAndFavoritesCombineCorrectly() {
    MainActivity a =
        (MainActivity)
            inst.startActivitySync(
                new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    try {
      inst.runOnMainSync(
          () -> {
            assertEquals(32, a.adapter.getItemCount());
            a.category = "Тарих";
            a.filter();
            assertEquals(8, a.adapter.getItemCount());
            a.query = "Сауран";
            a.filter();
            assertEquals(1, a.adapter.getItemCount());
            a.maxPrice = 20000;
            a.filter();
            assertEquals(0, a.adapter.getItemCount());
            a.maxPrice = 0;
            a.query = "";
            a.category = "Барлығы";
            Store.toggle(context, 1);
            a.page = "Таңдаулы";
            a.show();
            assertEquals(1, a.adapter.getItemCount());
            a.maxDays = 1;
            a.filter();
            assertEquals(0, a.adapter.getItemCount());
          });
    } finally {
      inst.runOnMainSync(a::finish);
    }
  }

  @Test
  public void detailShowsCorrectPlace() {
    DetailActivity a =
        (DetailActivity)
            inst.startActivitySync(
                new Intent(context, DetailActivity.class)
                    .putExtra("place", 9)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    try {
      inst.runOnMainSync(
          () -> {
            assertEquals(9, a.place.id);
            assertEquals("Қожа Ахмет Ясауи кесенесі", a.place.name);
            a.favorite.performClick();
            assertTrue(Store.favorite(context, 9));
          });
    } finally {
      inst.runOnMainSync(a::finish);
    }
  }

  @Test
  public void bookingRejectsInvalidThenSavesValidOnlyOnce() {
    BookingActivity a =
        (BookingActivity)
            inst.startActivitySync(
                new Intent(context, BookingActivity.class)
                    .putExtra("place", 1)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    try {
      inst.runOnMainSync(
          () -> {
            com.google.android.material.button.MaterialButton button = Ui.button(a, "test");
            a.submit(button);
            assertEquals(0, Store.bookings(context).length());
            a.name.setText("Тест Саяхатшы");
            a.phone.setText("+7 701 123 45 67");
            a.email.setText("traveler@example.com");
            a.consent.setChecked(true);
            a.adults.setSelection(1);
            a.children.setSelection(1);
            a.submit(button);
            assertEquals(1, Store.bookings(context).length());
            assertEquals(169000, Store.bookings(context).optJSONObject(0).optLong("total"));
            a.submit(button);
            assertEquals(1, Store.bookings(context).length());
          });
    } finally {
      inst.runOnMainSync(a::finish);
    }
  }
}
