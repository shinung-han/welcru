import { Shell } from "@/components/shell";
import { FILTERS } from "./filters";
import { PeopleView } from "./people-view";

export default async function PeoplePage({ searchParams }: PageProps<"/people">) {
  const { status, posting } = await searchParams;
  const filter = FILTERS.find((f) => f === status) ?? "전체";
  // 같은 화면에서 주소만 바뀌어도 고른 조건을 새로 적용한다.
  return (
    <Shell active="/people">
      <PeopleView key={`${filter} ${posting}`} start={filter} startPosting={typeof posting === "string" ? posting : ""} />
    </Shell>
  );
}
