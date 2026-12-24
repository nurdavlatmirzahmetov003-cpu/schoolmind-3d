package kz.sapar.travel;

import static org.junit.Assert.*;

import android.app.*;
import android.content.*;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.*;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class ExperienceTest {
  final Instrumentation inst = InstrumentationRegistry.getInstrumentation();
  final Context context = inst.getTargetContext();

  @Before
  public void clean() {
    Store.prefs(context).edit().clear().commit();
  }

  @After
  public void clear() {
    Store.prefs(context).edit().clear().commit();
  }

  @Test
  public void reviewsSaveDifferentStarRatingsAndRemainPerPlace() {
    Reviews.save(context, 1, "Айша", "Бағыттың күндік бағдарламасы ұнады", 5);
    Reviews.save(context, 1, "Ерлан", "Бұл жерге тағы барғым келеді", 3);
    assertEquals(2, Reviews.personal(context, 1).length());
    assertEquals(0, Reviews.personal(context, 2).length());
    assertTrue(Reviews.summary(context, 1).contains("4.0"));
    assertEquals("★★★★★", Reviews.stars(5));
    assertEquals("★☆☆☆☆", Reviews.stars(1));
  }

  @Test
  public void reviewRejectsInvalidRating() {
    try {
      Reviews.save(context, 1, "Айша", "Ұзын және жарамды пікір мәтіні", 6);
      fail("Invalid stars accepted");
    } catch (IllegalArgumentException expected) {
    }
    assertEquals(0, Reviews.personal(context, 1).length());
  }

  @Test
  public void travelPassportCountsUniquePlaces() {
    assertEquals(0, TravelExtras.visits(context));
    Store.prefs(context)
        .edit()
        .putBoolean("visited_1", true)
        .putBoolean("visited_9", true)
        .commit();
    assertEquals(2, TravelExtras.visits(context));
    assertEquals("Алғашқы қадам", TravelExtras.level(2));
    Store.prefs(context).edit().putBoolean("visited_1", false).commit();
    assertEquals(1, TravelExtras.visits(context));
    assertEquals("Елтанушы", TravelExtras.level(8));
  }

  @Test
  public void checklistStatePersistsAndHasSpecificEquipment() {
    Place p = Store.find(context, 9);
    assertEquals(7, TravelExtras.essentials(p).length);
    assertTrue(TravelExtras.essentials(p)[6].contains("Мәдени"));
    Store.prefs(context).edit().putBoolean("packing_9_0", true).commit();
    assertTrue(Store.prefs(context).getBoolean("packing_9_0", false));
    assertFalse(Store.prefs(context).getBoolean("packing_1_0", false));
  }

  @Test
  public void popularCarouselHasFourRealCataloguePlaces() {
    PromoActivity a =
        (PromoActivity)
            inst.startActivitySync(
                new Intent(context, PromoActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    try {
      inst.runOnMainSync(
          () -> {
            assertEquals(4, a.carousel.getAdapter().getItemCount());
            for (int id : a.ids) assertNotNull(Store.find(context, id));
          });
    } finally {
      inst.runOnMainSync(a::finish);
    }
  }

  @Test
  public void welcomeCompilesShadersAndRendersReal3DFrames() throws Exception {
    WelcomeActivity a =
        (WelcomeActivity)
            inst.startActivitySync(
                new Intent(context, WelcomeActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    try {
      long deadline = android.os.SystemClock.uptimeMillis() + 12000;
      while (!a.globe.scene.ready && android.os.SystemClock.uptimeMillis() < deadline)
        Thread.sleep(100);
      assertTrue("3D shader initialization failed", a.globe.scene.ready);
      int first = a.globe.scene.frames;
      long drawDeadline=android.os.SystemClock.uptimeMillis()+8000;
      while(a.globe.scene.frames<=first && android.os.SystemClock.uptimeMillis()<drawDeadline)Thread.sleep(100);
      assertTrue("3D renderer stopped", a.globe.scene.frames > first);
    } finally {
      inst.runOnMainSync(a::finish);
    }
  }
}
