export default { layout: "property.njk", section: "properties", permalink: d => d.hidden ? false : `/properties/${d.page.fileSlug}.html` };
