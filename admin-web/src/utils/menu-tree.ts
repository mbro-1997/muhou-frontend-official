/** 保留匹配节点的上级，使筛选后的树仍可定位到原目录。 */
export function filterTree<T extends { children: T[] }>(nodes: T[], matches: (node: T) => boolean): T[] {
  return nodes.flatMap(node => {
    const children = filterTree(node.children, matches);
    return matches(node) || children.length ? [{ ...node, children }] : [];
  });
}

export function branchIds<T extends { id: string; children: T[] }>(nodes: T[]): string[] {
  return nodes.flatMap(node => node.children.length ? [node.id, ...branchIds(node.children)] : []);
}
