import { ArrowUpRight } from "lucide-react";
import type { CSSProperties } from "react";
import deployments from "../../deployments.json";

const toFund = (rule: string) => rule.endsWith("went to the fund");
// The fund's row last, where the money changes column.
const PROOFS = deployments.proofs.toSorted((a, b) => Number(toFund(a.rule)) - Number(toFund(b.rule)));
const CELL = "w-[17%] py-4 text-center text-card font-bold tabular-nums max-sm:w-14 @max-2xs:w-auto";
// Too narrow for four columns, or very large text: what happened stands above its three amounts.
const ROW = "@max-2xs:grid @max-2xs:grid-cols-3";
const WHOLE = "@max-2xs:col-span-3";

/** Each way a deposit can leave the contract, who gets it, and a transaction that did it. */
export function DepositRules() {
  return (
    <div className="@container">
      <table className="w-full @max-2xs:block border-collapse text-left [&_:focus-visible]:outline-white">
        <thead className="@max-2xs:block">
          <tr className={`${ROW} border-b border-white/25 align-bottom text-sm`}>
            <th scope="col" className={`${WHOLE} py-3 pr-3 font-semibold`}>What happened to a $5 deposit</th>
            {["Guest", "Fund", "You"].map((who) => <th key={who} scope="col" className="py-3 text-center font-semibold">{who}</th>)}
          </tr>
        </thead>
        <tbody className="@max-2xs:block">
          {PROOFS.map(({ rule, hash }, i) => (
            <tr key={hash} style={{ "--row": i } as CSSProperties} className={`${ROW} group relative border-b border-white/15 transition-colors hover:bg-white/5`}>
              <th scope="row" className={`${WHOLE} py-4 pr-3 font-semibold wait:opacity-0 go:animate-arrive [--wait:calc(var(--row)*110ms)] lg:text-card`}>
                <a
                  className="inline-flex items-center gap-2 after:absolute after:inset-0"
                  href={`https://stellar.expert/explorer/testnet/tx/${hash}`}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Public record of ${rule} on stellar.expert, opens in a new tab`}
                >
                  {rule.split(/, (?:and|so) /)[0]}
                  <ArrowUpRight aria-hidden className="size-5 shrink-0 text-white/60 transition-[translate,color] duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" />
                </a>
              </th>
              <Amount on={!toFund(rule)} />
              <Amount on={toFund(rule)} />
              <td className={`${CELL} bg-white/8`}>$0</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const Amount = ({ on }: { on: boolean }) => (
  <td className={CELL}>
    {on
      ? <span className="inline-block wait:opacity-0 go:animate-seat [--wait:calc(var(--row)*110ms+350ms)]">$5</span>
      : <span className="font-normal text-white/60">–</span>}
  </td>
);
