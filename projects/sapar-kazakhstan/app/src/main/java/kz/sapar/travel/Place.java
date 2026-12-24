package kz.sapar.travel;

import java.util.*;
import org.json.*;

public final class Place {
  public final int id, price, days;
  public final String name, category, region, departure, season, description, photo, source;
  public final List<String> highlights = new ArrayList<>(), itinerary = new ArrayList<>();

  Place(JSONObject o) throws JSONException {
    id = o.getInt("id");
    price = o.getInt("price");
    days = o.getInt("days");
    name = o.getString("name");
    category = o.getString("category");
    region = o.getString("region");
    departure = o.getString("departure");
    season = o.getString("season");
    description = o.getString("description");
    photo = o.getString("photo");
    source = o.getString("source");
    JSONArray h = o.getJSONArray("highlights"), t = o.getJSONArray("itinerary");
    for (int i = 0; i < h.length(); i++) highlights.add(h.getString(i));
    for (int i = 0; i < t.length(); i++) itinerary.add(t.getJSONObject(i).getString("text"));
  }
}
