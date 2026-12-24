package com.example.studentdigitalprofile;

import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.pdf.PdfDocument;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextPaint;
import java.io.OutputStream;

final class ResumePdf {
    static void write(String text, int accent, OutputStream output) throws Exception {
        TextPaint paint = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        paint.setColor(Color.rgb(28, 35, 42)); paint.setTextSize(12);
        StaticLayout layout = StaticLayout.Builder.obtain(text, 0, text.length(), paint, 499)
                .setAlignment(Layout.Alignment.ALIGN_NORMAL).setLineSpacing(5, 1).setIncludePad(false).build();
        PdfDocument document = new PdfDocument();
        try {
            int first = 0, pageNumber = 1;
            while (first < layout.getLineCount()) {
                int top = layout.getLineTop(first), last = first;
                while (last + 1 < layout.getLineCount() && layout.getLineBottom(last + 1) - top <= 696) last++;
                int bottom = layout.getLineBottom(last);
                PdfDocument.Page page = document.startPage(new PdfDocument.PageInfo.Builder(595, 842, pageNumber).create());
                Canvas canvas = page.getCanvas();
                Paint header = new Paint(Paint.ANTI_ALIAS_FLAG); header.setColor(accent);
                canvas.drawRect(48, 36, 547, 42, header);
                canvas.save(); canvas.translate(48, 66); canvas.clipRect(0, 0, 499, bottom - top);
                canvas.translate(0, -top); layout.draw(canvas); canvas.restore();
                header.setTextSize(10); canvas.drawText("CV / " + pageNumber, 48, 808, header);
                document.finishPage(page); first = last + 1; pageNumber++;
            }
            document.writeTo(output);
        } finally { document.close(); }
    }
}
