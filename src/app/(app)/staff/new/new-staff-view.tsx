"use client";

import { shiftsOf } from "@/domain/department";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageTitle } from "@/components/page-title";
import { StaffForm } from "@/components/staff-form";
import { addStaff } from "@/state/actions";
import { updateWorkplace, useWorkplace } from "@/state/store";

export function NewStaffView() {
  const w = useWorkplace();
  const router = useRouter();
  return (
    <>
      <PageTitle back={{ href: "/staff", label: "직원" }} title="이미 일하고 있는 직원을 추가합니다">
        새로 뽑은 사람은 여기서 적지 않아도 됩니다. <Link href="/joining" className="whitespace-nowrap text-ink underline">입사와 30일</Link>에서 발령일이 되면 저절로 직원이 됩니다.
      </PageTitle>
      <StaffForm
        start={{ name: "", dept: w.departments[0].id, shift: shiftsOf(w, w.departments[0].id)[0].id, weekend: "없음", joinedOn: w.today }}
        onCancel={() => router.push("/staff")}
        onSave={(d) => { updateWorkplace(addStaff({ ...d, joinedOn: d.joinedOn ?? w.today }), { kind: "배치", text: `${d.name} 님을 직원에 추가함` }); router.push("/staff"); }}
      />
    </>
  );
}
