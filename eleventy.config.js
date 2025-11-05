import { DateTime } from "luxon";
import htmlmin from "html-minifier-terser";
import fs from "fs";
import path from "path";
import markdownIt from "markdown-it";
import markdownItFootnote from "markdown-it-footnote";

export default function(eleventyConfig) {
  // Configure markdown-it with footnotes
  const markdownLib = markdownIt({
    html: true,
    breaks: false,
    linkify: true
  }).use(markdownItFootnote);
  
  eleventyConfig.setLibrary("md", markdownLib);
  eleventyConfig.addPassthroughCopy({ "src/assets": "assets" });
  eleventyConfig.addPassthroughCopy({ "node_modules/sakura.css/css": "css" });
  
  // Year shortcode (usage: {% year %})
  eleventyConfig.addShortcode("year", () => `${new Date().getFullYear()}`);
  
  // Nunjucks date filter (usage: {{ someDate | date("LLL d, yyyy") }})
  eleventyConfig.addNunjucksFilter("date", function(dateObj, format = "yyyy-LL-dd") {
    if (!dateObj) {
      return "";
    }
    // Support Date instances and date-like strings
    const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
    return DateTime.fromJSDate(d, { zone: "utc" }).toFormat(format);
  });

  // Additional date filters
  eleventyConfig.addFilter("date_to_string", function(dateObj) {
    if (!dateObj) return "";
    const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
    return DateTime.fromJSDate(d, { zone: "utc" }).toFormat("dd LLL yyyy");
  });

  eleventyConfig.addFilter("date_to_xmlschema", function(dateObj) {
    if (!dateObj) return "";
    const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
    return DateTime.fromJSDate(d, { zone: "utc" }).toISO();
  });

  // Array manipulation filters
  eleventyConfig.addFilter("group_by", function(array, key) {
    if (!Array.isArray(array)) return array;
    return array.reduce((result, item) => {
      const value = item[key];
      if (!result[value]) {
        result[value] = [];
      }
      result[value].push(item);
      return result;
    }, {});
  });

  eleventyConfig.addFilter("sort_by", function(array, key) {
    if (!Array.isArray(array)) return array;
    return [...array].sort((a, b) => {
      const aVal = a[key];
      const bVal = b[key];
      if (aVal < bVal) return -1;
      if (aVal > bVal) return 1;
      return 0;
    });
  });

  eleventyConfig.addFilter("where", function(array, key, value) {
    if (!Array.isArray(array)) return array;
    return array.filter(item => item[key] === value);
  });

  // Utility filters
  eleventyConfig.addFilter("number_of_words", function(content) {
    if (!content) return 0;
    const text = content.replace(/<[^>]*>/g, ""); // Strip HTML tags
    const words = text.trim().split(/\s+/);
    return words.filter(word => word.length > 0).length;
  });

  eleventyConfig.addFilter("limit", function(array, limit) {
    if (!Array.isArray(array)) return array;
    return array.slice(0, limit);
  });

  eleventyConfig.addFilter("truncate", function(text, length = 150) {
    if (!text || text.length <= length) return text;
    return text.substring(0, length).trim() + "...";
  });

  eleventyConfig.addFilter("escape", function(text) {
    if (!text) return "";
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  });

  eleventyConfig.addFilter("striptags", function(text) {
    if (!text) return "";
    return text.replace(/<[^>]*>/g, "");
  });
  
  // Inline CSS shortcode
  eleventyConfig.addShortcode("inlineCSS", function(cssPath) {
    const fullPath = path.join(process.cwd(), cssPath);
    try {
      const cssContent = fs.readFileSync(fullPath, "utf-8");
      return `<style>${cssContent}</style>`;
    } catch (err) {
      console.error(`Error reading CSS file: ${cssPath}`, err);
      return "";
    }
  });
  
  // HTML minification transform
  eleventyConfig.addTransform("htmlmin", function(content) {
    if (this.page.outputPath && this.page.outputPath.endsWith(".html")) {
      return htmlmin.minify(content, {
        useShortDoctype: true,
        removeComments: true,
        collapseWhitespace: true,
        minifyCSS: true,
        minifyJS: true,
      });
    }
    return content;
  });
  
  eleventyConfig.addCollection("posts", (collection) =>
    collection.getFilteredByGlob("src/blog/**/*.md").sort((a, b) => b.date - a.date)
  );

  // Create a collection of all tags
  eleventyConfig.addCollection("tagList", (collection) => {
    const tagSet = new Set();
    const allItems = collection.getAll();
    
    allItems.forEach((item) => {
      const tags = item.data.tags || [];
      const tagArray = Array.isArray(tags) ? tags : [tags];
      tagArray.forEach((tag) => {
        if (tag && tag !== "posts") {
          tagSet.add(tag);
        }
      });
    });
    
    // Create a collection for each tag
    const tagList = Array.from(tagSet).sort();
    tagList.forEach((tag) => {
      eleventyConfig.addCollection(tag, (collection) => {
        return collection.getAll().filter((item) => {
          const tags = item.data.tags || [];
          const tagArray = Array.isArray(tags) ? tags : [tags];
          return tagArray.includes(tag);
        });
      });
    });
    
    return tagList;
  });

  // Add slugify filter
  eleventyConfig.addFilter("slugify", function(text) {
    if (!text) return "";
    return text
      .toString()
      .toLowerCase()
      .trim()
      .replace(/\s+/g, "-")
      .replace(/[^\w\-]+/g, "")
      .replace(/\-\-+/g, "-");
  });

  return {
    dir: { input: "src", includes: "_includes", layouts: "_layouts" },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
}
