import { useMemo } from "react";
import { useGithubRepositories } from "./useGithubRepositories";
import { useGithubUser } from "./useGithubUser";

export function useGithubCompare(username1, username2) {
  const firstUser = useGithubUser(username1);
  const firstRepos = useGithubRepositories(username1);
  const secondUser = useGithubUser(username2);
  const secondRepos = useGithubRepositories(username2);
  const queries = [firstUser, firstRepos, secondUser, secondRepos];

  const data = useMemo(() => {
    if (!firstUser.data || !firstRepos.data || !secondUser.data || !secondRepos.data) {
      return undefined;
    }

    return {
      first: { user: firstUser.data, repositories: firstRepos.data },
      second: { user: secondUser.data, repositories: secondRepos.data },
    };
  }, [firstUser.data, firstRepos.data, secondUser.data, secondRepos.data]);

  const failed = queries.filter((query) => query.isError);

  return {
    data,
    error: failed[0]?.error,
    isError: failed.length > 0,
    isLoading: queries.some((query) => query.isLoading),
    isFetching: queries.some((query) => query.isFetching),
    refetch: () => Promise.all(failed.map((query) => query.refetch({ cancelRefetch: false }))),
  };
}
