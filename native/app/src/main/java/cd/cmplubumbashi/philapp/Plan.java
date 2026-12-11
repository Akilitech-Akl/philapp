package cd.cmplubumbashi.philapp;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;

/** Guide de lecture 2027 (assets/plan.json, généré depuis js/plan.js) : chapitres du jour. */
final class Plan {
    static final class Day {
        final int month, day;              // month 0..11
        final List<int[]> chapters = new ArrayList<>(); // [livre 1..66, chapitre]
        String verse = "";
        boolean catchup;
        Day(int m, int d) { month = m; day = d; }
    }

    private static JSONObject cache;

    private static synchronized JSONObject load(Context c) throws Exception {
        if (cache != null) return cache;
        try (InputStream in = c.getAssets().open("plan.json")) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            cache = new JSONObject(out.toString(StandardCharsets.UTF_8.name()));
        }
        return cache;
    }

    static Day today(Context c, String plan) {
        Calendar cal = Calendar.getInstance();
        int m = cal.get(Calendar.MONTH), d = cal.get(Calendar.DAY_OF_MONTH);
        if (m == 1 && d == 29) d = 28;
        Day day = new Day(m, d);
        try {
            JSONObject all = load(c);
            JSONArray months = all.optJSONArray("en".equals(plan) ? "en" : "fr");
            JSONArray month = months.getJSONArray(m);
            if (d - 1 < month.length()) {
                JSONObject e = month.getJSONObject(d - 1);
                day.verse = e.optString("v", "");
                day.catchup = e.optInt("r", 0) == 1;
                JSONArray ch = e.getJSONArray("c");
                for (int i = 0; i < ch.length(); i++) {
                    JSONArray x = ch.getJSONArray(i);
                    day.chapters.add(new int[]{x.getInt(0), x.getInt(1)});
                }
            }
        } catch (Exception ignored) { }
        if (day.chapters.isEmpty()) day.chapters.add(new int[]{19, 23}); // Psaume 23 en dernier recours
        return day;
    }

    static String bookName(Context c, int book, String lang) {
        try {
            JSONArray b = load(c).getJSONArray("books").getJSONArray(book - 1);
            return b.getString("en".equals(lang) ? 1 : 0);
        } catch (Exception e) {
            return "#" + book;
        }
    }

    static String chapterLabel(Context c, int[] bc, String lang) {
        return bookName(c, bc[0], lang) + " " + bc[1];
    }

    /** « Genèse 1–4 · Exode 1 » */
    static String label(Context c, Day day, String lang) {
        StringBuilder sb = new StringBuilder();
        int i = 0;
        List<int[]> l = day.chapters;
        while (i < l.size()) {
            int b = l.get(i)[0];
            if (sb.length() > 0) sb.append(" · ");
            sb.append(bookName(c, b, lang)).append(' ');
            boolean firstRange = true;
            while (i < l.size() && l.get(i)[0] == b) {
                int a = l.get(i)[1], z = a;
                while (i + 1 < l.size() && l.get(i + 1)[0] == b && l.get(i + 1)[1] == z + 1) { i++; z++; }
                if (!firstRange) sb.append(", ");
                sb.append(a == z ? String.valueOf(a) : a + "–" + z);
                firstRange = false;
                i++;
            }
        }
        return sb.toString();
    }

    /** Enregistrements WordProject : 7 = Louis Segond (fr), 1 = King James (en). */
    static String audioUrl(int[] bc, String lang) {
        int code = "en".equals(lang) ? 1 : 7;
        return "https://www.wordproaudio.net/bibles/app/audio/" + code + "/" + bc[0] + "/" + bc[1] + ".mp3";
    }

    private Plan() { }
}
