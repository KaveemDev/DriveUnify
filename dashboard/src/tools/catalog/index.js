import { TOOL_CATEGORIES } from './categories.js';
import { TOOLS_REGISTRY } from './toolsRegistry.js';

export { TOOL_CATEGORIES, TOOLS_REGISTRY };

const toolsById = new Map(TOOLS_REGISTRY.map((tool) => [tool.id, tool]));

export function getToolById(id) {
  return toolsById.get(id) || null;
}

export function getToolsByCategory(catId) {
  if (!catId || catId === 'all') return TOOLS_REGISTRY;
  return TOOLS_REGISTRY.filter((tool) => tool.category === catId);
}

export function searchTools(query, categoryId = null) {
  const pool = getToolsByCategory(categoryId);
  const q = (query || '').trim().toLowerCase();
  if (!q) return pool;

  const terms = q.split(/\s+/).filter(Boolean);
  return pool.filter((tool) => {
    const haystack = [
      tool.name,
      tool.id,
      tool.description,
      tool.searchIntent,
      tool.category,
      ...(tool.tags || []),
    ]
      .join(' ')
      .toLowerCase();

    return terms.every((term) => haystack.includes(term));
  });
}

export function getPopularTools() {
  return TOOLS_REGISTRY.filter((tool) => tool.popular);
}

export function getCategoryCounts() {
  const counts = {};
  for (const cat of TOOL_CATEGORIES) {
    counts[cat.id] = 0;
  }
  for (const tool of TOOLS_REGISTRY) {
    counts[tool.category] = (counts[tool.category] || 0) + 1;
  }
  return counts;
}
