import { useState, useTransition } from 'react';
import { addLink, changeLink, removeLink } from '@/modules/family/services/actions';
import { defaultKind, type FoundPerson, type LinkKind, type LinkRelation, type Outcome } from '@/modules/family/services';

type LinkedKin = { displayName: string; linkId: string; relation: LinkRelation };

/** Where the call came from, so its banner shows beside it: the add form or the list of links. */
export type OutcomeSource = 'add' | 'list';

/**
 * The Link family screen's state and calls. One call runs at a time; every
 * link button is disabled while it is pending (Design).
 */
export function useLinkFamily(personId: string) {
  const [relation, setRelation] = useState<LinkRelation>('parent');
  const [kind, setKind] = useState<LinkKind>(defaultKind('parent'));
  const [chosen, setChosen] = useState<FoundPerson | undefined>();
  const [outcome, setOutcome] = useState<{ source: OutcomeSource; outcome: Outcome } | undefined>();
  const [isPending, startTransition] = useTransition();

  // A warning answers one request; a changed relation or type is a new request,
  // so "Keep the link" can never save something the admin was not warned about (AD-17).
  const clearAddOutcome = () => setOutcome((current) => (current?.source === 'add' ? undefined : current));
  const chooseRelation = (next: LinkRelation) => {
    setRelation(next);
    setKind(defaultKind(next));
    clearAddOutcome();
  };
  const chooseKind = (next: LinkKind) => {
    setKind(next);
    clearAddOutcome();
  };
  const choose = (person: FoundPerson | undefined) => {
    setChosen(person);
    setOutcome(undefined);
  };
  const add = (acknowledgeWarnings: boolean) => {
    if (!chosen) {
      return;
    }
    const other = chosen;
    startTransition(async () => {
      const reply = await addLink({ personId, relation, otherId: other.id, kind, acknowledgeWarnings });
      if (reply.kind === 'saved') {
        setOutcome({ source: 'add', outcome: { kind: 'linked', name: other.name } });
        setChosen(undefined);
        return;
      }
      setOutcome({ source: 'add', outcome: reply });
    });
  };
  const change = (kin: LinkedKin, next: LinkKind) => {
    startTransition(async () => {
      const reply = await changeLink(kin.relation, kin.linkId, next);
      setOutcome(reply.kind === 'saved' ? undefined : { source: 'list', outcome: reply });
    });
  };
  const remove = (kin: LinkedKin) => {
    startTransition(async () => {
      const reply = await removeLink(kin.relation, kin.linkId);
      setOutcome({ source: 'list', outcome: reply.kind === 'saved' ? { kind: 'removed', name: kin.displayName } : reply });
    });
  };
  const markOffline = () => setOutcome({ source: 'add', outcome: { kind: 'offline' } });
  const outcomeFor = (source: OutcomeSource): Outcome | undefined => (outcome?.source === source ? outcome.outcome : undefined);
  const isOffline = outcome?.outcome.kind === 'offline';

  return { relation, chooseRelation, kind, chooseKind, chosen, choose, outcomeFor, isOffline, isPending, add, change, remove, markOffline };
}
