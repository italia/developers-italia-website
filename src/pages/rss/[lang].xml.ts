import rss from "@astrojs/rss";
import StructuredTextRssAdapter from "@components/cms-adapters/datocms/StructuredTextRssAdapter.astro";
import type { SiteLocale } from "@graphql/types";
import { DatoBlockModel } from "@utils/cmsMapper";
import { getLocaleValue } from "@utils/getLocaleValue";
import { linkResolver } from "@utils/linkResolver";
import { isNewsStoryClass } from "@utils/storyClassification";
import type { APIRoute } from "astro";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { getCollection, getEntry } from "astro:content";

const FEED_TITLE = "Developers Italia news feed";
const FEED_DESCRIPTION: Record<SiteLocale, string> = {
  it: "Ultimi articoli e notizie pubblicati su Developers Italia.",
  en: "Latest articles and news published on Developers Italia.",
};
const MAX_ITEMS = 50;

export async function getStaticPaths() {
  const response = await getEntry("locales", "site-locales");

  const locales = response?.data.locales;
  if (!locales) throw new Error("Locales not found");

  return locales.map((lang) => ({
    params: {
      lang,
    },
  }));
}

export const prerender = true;

export const GET: APIRoute = async ({ params, site }) => {
  const lang = params.lang as SiteLocale;

  if (!lang) {
    return new Response("Language parameter is missing", { status: 400 });
  }

  const responseCollection = await getEntry("documents", "all-documents");
  const articles = responseCollection?.data.allArticles;

  if (!articles) {
    return new Response("No articles to feed", { status: 400 });
  }

  const stories = await getCollection("story_content");

  // Le notizie sono `story_item` e il loro contenuto è una lista di blocchi:
  // nel feed riportiamo solo i testi, perché titolo e sottotitolo del blocco
  // IntroArticle sono già in `title` e `description`.
  const entries = [
    ...articles.map((article) => {
      const content = getLocaleValue(article.allContentLocales, lang, null);

      return {
        record: article,
        date: new Date(article.publishedAt),
        texts: content ? [content] : [],
      };
    }),
    ...stories
      .map((story) => story.data)
      .filter((story) => isNewsStoryClass(story.articleClassification?.id))
      .map((story) => ({
        record: story,
        date: new Date(story.dateOfPublication ?? story.publishedAt),
        texts: (
          getLocaleValue(story.allContentLocales, lang, null) ?? []
        ).flatMap((block) =>
          block.componentName === DatoBlockModel.StructuredText
            ? [block.textContent]
            : [],
        ),
      })),
  ]
    .filter(({ record }) => record.locales.includes(lang))
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, MAX_ITEMS);

  const container = await AstroContainer.create();

  const items = await Promise.all(
    entries.map(async ({ record, date, texts }) => {
      const body = await Promise.all(
        texts.map((block) =>
          container.renderToString(StructuredTextRssAdapter, {
            props: { block },
            locals: { lang, recordId: record.id },
            partial: true,
          }),
        ),
      );

      return {
        title: getLocaleValue(record.allTitleLocales, lang, ""),
        description: getLocaleValue(record.allParagraphLocales, lang, "") || "",
        link: linkResolver(record.id, lang),
        pubDate: date,
        content: body.join(""),
      };
    }),
  );

  return rss({
    title: FEED_TITLE,
    description: FEED_DESCRIPTION[lang],
    site: site!,
    items,
    customData: `<language>${lang}</language>`,
  });
};
