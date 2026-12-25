/** What turns the id list `from` into `to`: the ids `added` and those `removed`. */
export default function idsDifference(from: readonly string[], to: readonly string[]) {
  return { added: to.filter((id) => !from.includes(id)), removed: from.filter((id) => !to.includes(id)) };
}
