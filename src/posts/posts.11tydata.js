export default { layout: "post.njk", section: "blog", permalink: d => d.draft ? false : `/blog/${d.page.fileSlug}.html` };
