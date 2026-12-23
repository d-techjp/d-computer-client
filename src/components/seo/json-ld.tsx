/**
 * Emits one schema.org JSON-LD block. Search engines read price, stock and breadcrumbs
 * from here for rich results; it renders nothing visible.
 *
 * `<` is escaped because the data includes admin-entered text (product names,
 * descriptions): a literal `</script>` inside it would otherwise end the block early.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
