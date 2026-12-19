export function paginate(items, page, perPage) {
    const pages = Math.max(1, Math.ceil(items.length / perPage));
    const current = Math.min(Math.max(1, page), pages);
    const start = (current - 1) * perPage;
    return { data: items.slice(start, start + perPage), page: current, pages, total: items.length };
}
//# sourceMappingURL=paginate.js.map