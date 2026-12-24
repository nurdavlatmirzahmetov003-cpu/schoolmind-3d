package com.example.stage2serviceplatform;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertThrows;

import org.junit.Test;

public class RemoteArticleParserTest {
    @Test
    public void parserConvertsJsonIntoModel() {
        // СҰРАҚ 15 ЖАУАБЫ: JSON parsing интернетсіз unit test арқылы тексеріледі.
        String json = "{\"userId\":1,\"id\":15,\"title\":\"Service fetch\",\"body\":\"JSON body\"}";

        RemoteArticle article = RemoteArticleParser.fromJson(json);
        RemoteArticleValidator.requireValid(article);

        assertEquals(15, article.getId());
        assertEquals("Service fetch", article.getTitle());
    }

    @Test
    public void validatorRejectsIncompleteData() {
        // СҰРАҚ 15 ЖАУАБЫ: Толық емес дерек storage немесе UI-ға жіберілмей тұрып ұсталады.
        RemoteArticle article = new RemoteArticle(1, 0, "", "body");

        assertThrows(IllegalArgumentException.class, () -> RemoteArticleValidator.requireValid(article));
    }
}
