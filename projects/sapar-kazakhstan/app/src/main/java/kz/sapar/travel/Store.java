package kz.sapar.travel;

import android.content.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.*;

public final class Store {
  private static List<Place> catalogue;

  public static synchronized List<Place> places(Context c) {
    if (catalogue == null) {
      catalogue = new ArrayList<>();
      try {
        JSONArray a = new JSONArray(asset(c, "places.json"));
        for (int i = 0; i < a.length(); i++) catalogue.add(new Place(a.getJSONObject(i)));
      } catch (Exception e) {
        throw new IllegalStateException("Каталог оқылмады", e);
      }
    }
    return catalogue;
  }

  public static String asset(Context c, String path) throws IOException {
    try (InputStream in = c.getAssets().open(path);
        ByteArrayOutputStream out = new ByteArrayOutputStream()) {
      byte[] b = new byte[8192];
      int n;
      while ((n = in.read(b)) != -1) out.write(b, 0, n);
      return out.toString(StandardCharsets.UTF_8.name());
    }
  }

  public static Place find(Context c, int id) {
    for (Place p : places(c)) if (p.id == id) return p;
    return null;
  }

  public static android.content.SharedPreferences prefs(Context c) {
    return c.getSharedPreferences("sapar", Context.MODE_PRIVATE);
  }

  public static boolean favorite(Context c, int id) {
    return prefs(c).getBoolean("fav_" + id, false);
  }

  public static void toggle(Context c, int id) {
    prefs(c).edit().putBoolean("fav_" + id, !favorite(c, id)).apply();
  }

  public static JSONArray bookings(Context c) {
    try {
      return new JSONArray(prefs(c).getString("bookings", "[]"));
    } catch (JSONException e) {
      return new JSONArray();
    }
  }

  public static void save(Context c, JSONObject booking) {
    JSONArray a = bookings(c);
    a.put(booking);
    prefs(c).edit().putString("bookings", a.toString()).apply();
  }

  public static void cancel(Context c, String id) {
    JSONArray a = bookings(c);
    for (int i = 0; i < a.length(); i++) {
      JSONObject o = a.optJSONObject(i);
      if (o != null && id.equals(o.optString("id")))
        try {
          o.put("status", "Бас тартылды");
        } catch (JSONException ignored) {
        }
    }
    prefs(c).edit().putString("bookings", a.toString()).apply();
  }

  public static String money(long amount) {
    return String.format(new Locale("kk", "KZ"), "%,d ₸", amount).replace(',', ' ');
  }

  public static long total(Place p, int adults, int children) {
    return (long) p.price * adults + (long) p.price * children * 60 / 100;
  }
}
