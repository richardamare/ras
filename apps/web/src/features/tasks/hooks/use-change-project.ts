import * as ReactQuery from "@tanstack/react-query"

import * as UseSettled from "@/features/tasks/hooks/use-settled"
import * as Queries from "@/lib/api/generated/@tanstack/react-query.gen"
import type * as Api from "@/lib/api/generated/types.gen"

/** Saves one change to a project, shown in the projects list before the API answers and taken back if it refuses. */
export const useChangeProject = (id: string) => {
  const client = ReactQuery.useQueryClient()
  const settled = UseSettled.useSettled()
  const key = Queries.workProjectsOptions().queryKey
  const change = ReactQuery.useMutation({
    ...Queries.workChangeProjectMutation(),
    onMutate: async ({ body }) => {
      await client.cancelQueries({ queryKey: key })
      const before = client.getQueryData(key)
      client.setQueryData(key, (projects) =>
        projects?.map((project) => (project.id === id ? { ...project, ...body } : project))
      )
      return { before }
    },
    onError: (error, _variables, context) => {
      client.setQueryData(key, context?.before)
      settled.onError(error)
    },
    onSettled: settled.onSuccess
  })
  return (body: Api.WorkChangeProjectData["body"], onSuccess?: () => void) =>
    change.mutate({ path: { id }, body }, onSuccess === undefined ? {} : { onSuccess })
}
