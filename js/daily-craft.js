export const editor = [
  {
    parts: ['Each of the invoices', ' were', ' checked', ' by the accounts team', ' yesterday.'],
    error: 1, choices: [' have been', ' was', ' are'], answer: 1,
    why: 'Each takes a singular verb, and yesterday establishes the past tense.'
  },
  {
    parts: ['The revised schedule', ' takes', ' affect', ' at noon', ' on Monday.'],
    error: 2, choices: [' affected', ' effective', ' effect'], answer: 2,
    why: 'Take effect means to become operative. Effect is the noun in this expression.'
  },
  {
    parts: ['We received', ' less', ' applications', ' for the second round', ' than for the first.'],
    error: 1, choices: [' fewer', ' little', ' much'], answer: 0,
    why: 'Use fewer with countable plural nouns such as applications.'
  },
  {
    parts: ['The new procedure', ' prevents', ' staff', ' to bypass', ' the approval stage.'],
    error: 3, choices: [' for bypassing', ' from bypassing', ' of bypassing'], answer: 1,
    why: 'The usual construction is prevent someone from doing something.'
  },
  {
    parts: ['Before the workshop,', ' please', ' familiarise yourself', ' to', ' the booking system.'],
    error: 3, choices: [' at', ' by', ' with'], answer: 2,
    why: 'To learn how something works, familiarise yourself with it.'
  },
  {
    parts: ['The panel', ' discussed', ' about the proposal', ' during', ' its final session.'],
    error: 2, choices: [' the proposal', ' on the proposal', ' for the proposal'], answer: 0,
    why: 'Discuss takes a direct object. Here the proposal is what the panel discussed.'
  },
  {
    parts: ['The list of access codes', ' are', ' available', ' on the', ' staff portal.'],
    error: 1, choices: [' be', ' is', ' were'], answer: 1,
    why: 'The singular subject list takes a singular verb.'
  },
  {
    parts: ['For your records,', ' we have', ' enclosed', ' to a copy', ' of the receipt.'],
    error: 3, choices: [' at a copy', ' with a copy', ' a copy'], answer: 2,
    why: 'Enclose takes a direct object. A copy is the thing enclosed.'
  },
  {
    parts: ['Please let', ' Priya and I', ' know', ' if you need', ' a printed copy.'],
    error: 1, choices: [' Priya and me', ' Priya and mine', ' Priya and myself'], answer: 0,
    why: 'Use me after let because Priya and me is the object of the verb.'
  },
  {
    parts: ['The contractor', ' has been', ' working on site', ' since', ' three weeks.'],
    error: 3, choices: [' from', ' for', ' by'], answer: 1,
    why: 'For introduces a duration. Since introduces a starting point.'
  },
  {
    parts: ['The brief', ' lists', ' the three departments', ' whose’s managers', ' approved the change.'],
    error: 3, choices: [' who’s managers', ' whom managers', ' whose managers'], answer: 2,
    why: 'Whose already expresses possession. It needs no apostrophe.'
  },
  {
    parts: ['Could you', ' advice', ' the team', ' on how to', ' submit the claim?'],
    error: 1, choices: [' advise', ' advise to', ' advices'], answer: 0,
    why: 'Advise is the verb. Advice is the noun.'
  },
  {
    parts: ['There are', ' far', ' too much', ' abbreviations', ' in this draft.'],
    error: 2, choices: [' too many of', ' too many', ' too little'], answer: 1,
    why: 'Use many with a countable plural noun such as abbreviations.'
  },
  {
    parts: ['The labelling guide', ' is', ' intended', ' to ensure', ' consistentcy across teams.'],
    error: 4, choices: [' consistencey across teams.', ' consistancy across teams.', ' consistency across teams.'], answer: 2,
    why: 'Consistency is the spelling of the noun that means uniformity.'
  },
  {
    parts: ['We expect', ' monthly sales', ' to rise', ' by', ' the current level of ₹80,000 to ₹1,00,000.'],
    error: 3, choices: [' from', ' with', ' towards'], answer: 0,
    why: 'Use from for the starting figure and to for the final figure.'
  },
  {
    parts: ['The speaker is', ' scheduled', ' to arrive', ' in', ' 10 am.'],
    error: 3, choices: [' until', ' at', ' on'], answer: 1,
    why: 'Use at to introduce a specific clock time.'
  },
  {
    parts: ['The employee', ' who', ' laptop was damaged', ' has submitted', ' a claim.'],
    error: 1, choices: [' whom', ' who’s', ' whose'], answer: 2,
    why: 'Whose shows that the laptop belongs to the employee.'
  },
  {
    parts: ['The meeting', ' began', ' early', ' despite of', ' the transport disruption.'],
    error: 3, choices: [' despite', ' although', ' despite to'], answer: 0,
    why: 'Despite can go straight before a noun phrase without a preposition.'
  },
  {
    parts: ['Please', ' retain', ' a copy', ' of the form', ' for you records.'],
    error: 4, choices: [' for yours records.', ' for your records.', ' for you’re records.'], answer: 1,
    why: 'Your is the possessive form used before a noun.'
  },
  {
    parts: ['Once the update is installed,', ' close', ' and', ' re-opens', ' the application.'],
    error: 3, choices: [' reopening', ' reopened', ' reopen'], answer: 2,
    why: 'Use the base form for both commands, close and reopen.'
  },
  {
    parts: ['The new policy', ' applies', ' to', ' all', ' employee’s in the division.'],
    error: 4, choices: [' employees in the division.', ' employees’ in the division.', ' employee in the division.'], answer: 0,
    why: 'Employees is a regular plural and takes no apostrophe here.'
  }
];

export const smith = [
  { original: 'At this point in time, the archive is open to members of the public.', solution: 'The archive is now open to everyone.', extras: ['soon', 'staff'], why: 'Now replaces the longer time phrase, and everyone includes the public.' },
  { original: 'Please submit the completed application form no later than the end of the day on Friday.', solution: 'Submit the completed application by Friday.', extras: ['after', 'draft'], why: 'By Friday sets Friday as the last day to submit.' },
  { original: 'The launch was delayed as a consequence of a late delivery.', solution: 'The launch slipped because delivery was late.', extras: ['cancelled', 'early'], why: 'Because connects the delay directly to its cause.' },
  { original: 'We would be grateful if you could let us know whether you plan to attend the briefing.', solution: 'Please confirm whether you will attend the briefing.', extras: ['where', 'may'], why: 'Confirm whether asks for a clear yes or no.' },
  { original: 'In the event that you lose your pass, contact reception immediately.', solution: 'Report lost passes to reception immediately.', extras: ['when', 'eventually'], why: 'Report gives the reader a direct action.' },
  { original: 'There is a requirement for all visitors to show photo identification at reception.', solution: 'Visitors must show photo ID at reception.', extras: ['may', 'some'], why: 'Must states the requirement directly.' },
  { original: 'The printer is currently out of operation and cannot be used.', solution: 'The printer is out of service.', extras: ['available', 'soon'], why: 'Out of service conveys that the printer is unusable.' },
  { original: 'Payment must be made before we can begin to process your order.', solution: 'Pay before we process your order.', extras: ['after', 'deliver'], why: 'Two direct verbs make the sequence clear.' },
  { original: 'We have made a decision to retain the existing timetable for the time being.', solution: 'We will keep the timetable for now.', extras: ['replace', 'permanently'], why: 'Keep and for now preserve the decision and its temporary nature.' },
  { original: 'It is possible for staff to reserve a desk in advance.', solution: 'Staff can book desks in advance.', extras: ['must', 'rooms'], why: 'Can expresses the option and book names the action.' },
  { original: 'The two estimates are identical in every respect.', solution: 'The two estimates are identical.', extras: ['almost', 'similar'], why: 'Identical already expresses complete agreement.' },
  { original: 'Please make a note of the reference number so that you can use it later.', solution: 'Keep the reference number for later.', extras: ['discard', 'now'], why: 'Keep captures the purpose of recording the number.' },
  { original: 'The date on which the lease expires is 30 June.', solution: 'The lease expires on 30 June.', extras: ['begins', 'July'], why: 'Put the subject next to the verb to state the date directly.' },
  { original: 'We have received an insufficient number of survey responses to make a decision.', solution: 'We received too few responses to decide.', extras: ['many', 'guarantee'], why: 'Too few expresses a shortfall in the number of responses.' },
  { original: 'Please ensure that you are in possession of your receipt when requesting a refund.', solution: 'Bring your receipt to request a refund.', extras: ['send', 'exchange'], why: 'Bring tells the reader exactly what to do with the receipt.' },
  { original: 'In order to make space for additional stock, we moved the shelving.', solution: 'We moved shelving to accommodate additional stock.', extras: ['reduce', 'furniture'], why: 'To introduces the purpose in a single word.' },
  { original: 'Only those people who are members of the team are permitted to edit the file.', solution: 'Only team members may edit the file.', extras: ['view', 'all'], why: 'Put only next to team members to identify who has permission.' },
  { original: 'There was a substantial increase in energy costs last month.', solution: 'Energy costs rose sharply last month.', extras: ['fell', 'slightly'], why: 'Rose sharply conveys both the direction and size of the change.' },
  { original: 'Please be aware that the fare already includes the cost of luggage.', solution: 'The fare already includes luggage.', extras: ['excludes', 'tax'], why: 'The fare and what it includes can stand on their own.' },
  { original: 'The panel was unable to reach agreement on spending.', solution: 'The panel could not agree on spending.', extras: ['approved', 'timing'], why: 'Agree turns the abstract noun agreement into a direct verb.' },
  { original: 'You are under no obligation to reply to this message.', solution: 'You need not reply.', extras: ['must', 'attach'], why: 'Need not makes clear that a reply is optional.' }
];

export const compass = [
  { start: 'look', steps: [
    { hint: 'Make it a brief look.', choices: ['glance', 'stare', 'scan'], answer: 0, why: 'A glance is a quick look.' },
    { hint: 'Change to a fixed look that lasts.', choices: ['blink', 'stare', 'glimpse'], answer: 1, why: 'To stare is to look fixedly.' },
    { hint: 'Add an expression of anger.', choices: ['peer', 'gaze', 'glare'], answer: 2, why: 'To glare is to stare angrily.' }
  ] },
  { start: 'change', steps: [
    { hint: 'Make the change a small improvement to the wording of a draft.', choices: ['edit', 'replace', 'discard'], answer: 0, why: 'An edit changes part of a text.' },
    { hint: 'Make it an official change to an existing law.', choices: ['rewrite', 'amend', 'publish'], answer: 1, why: 'To amend is to alter a law or other formal text.' },
    { hint: 'Withdraw the law entirely.', choices: ['enact', 'codify', 'repeal'], answer: 2, why: 'Repeal removes a law from force.' }
  ] },
  { start: 'collect', steps: [
    { hint: 'Collect separate figures into a single table.', choices: ['compile', 'distribute', 'estimate'], answer: 0, why: 'Compile means bringing information together into an organised form.' },
    { hint: 'Add the figures together to give an overall number.', choices: ['filter', 'total', 'sample'], answer: 1, why: 'To total figures is to add them together.' },
    { hint: 'Divide that total by the number of figures.', choices: ['rank', 'round', 'average'], answer: 2, why: 'To average these figures is to calculate their arithmetic mean.' }
  ] },
  { start: 'ask', steps: [
    { hint: 'Make the request a search for information.', choices: ['explain', 'enquire', 'instruct'], answer: 1, why: 'To enquire is to ask for information.' },
    { hint: 'Make the questioning sustained and forceful.', choices: ['interrogate', 'welcome', 'announce'], answer: 0, why: 'To interrogate is to question someone intensively.' },
    { hint: 'Change to questioning a witness who has already been examined by the other side.', choices: ['interview', 'summon', 'cross-examine'], answer: 2, why: 'Cross-examination is questioning by the opposing side.' }
  ] },
  { start: 'uncertain', steps: [
    { hint: 'Shift to doubting whether a particular claim is true.', choices: ['undecided', 'distracted', 'sceptical'], answer: 2, why: 'Someone sceptical doubts the truth of a claim.' },
    { hint: 'Make the doubt an expectation that things will go badly.', choices: ['pessimistic', 'tentative', 'curious'], answer: 0, why: 'Pessimism is a tendency to expect bad outcomes.' },
    { hint: 'Reverse the expectation so the outcome looks favourable.', choices: ['cautious', 'optimistic', 'indifferent'], answer: 1, why: 'Optimism is a tendency to expect good outcomes.' }
  ] },
  { start: 'work', steps: [
    { hint: 'Narrow it to one piece of work someone has to do.', choices: ['career', 'task', 'trade'], answer: 1, why: 'A task is a specific piece of work.' },
    { hint: 'Expand it into a planned undertaking with several tasks.', choices: ['request', 'routine', 'project'], answer: 2, why: 'A project is a planned undertaking that can encompass many tasks.' },
    { hint: 'Expand it into a coordinated group of related projects.', choices: ['programme', 'deadline', 'meeting'], answer: 0, why: 'A programme can coordinate related projects towards a shared objective.' }
  ] },
  { start: 'give', steps: [
    { hint: 'Give the item temporarily with an expectation of return.', choices: ['lend', 'sell', 'donate'], answer: 0, why: 'Lend means giving someone temporary use of something.' },
    { hint: 'Switch to the action of the person receiving the item temporarily.', choices: ['grant', 'borrow', 'transfer'], answer: 1, why: 'The person who receives the item borrows it.' },
    { hint: 'Give the borrowed item back to its owner.', choices: ['keep', 'lend', 'return'], answer: 2, why: 'To return the item is to give it back.' }
  ] },
  { start: 'say', steps: [
    { hint: 'Say something in front of other people so it becomes public news.', choices: ['murmur', 'imply', 'announce'], answer: 2, why: 'To announce is to make something publicly known.' },
    { hint: 'Shift to making information known that was previously secret.', choices: ['disclose', 'summarise', 'quote'], answer: 0, why: 'To disclose is to reveal information that was hidden or private.' },
    { hint: 'Make it specifically an admission of wrongdoing.', choices: ['insist', 'confess', 'explain'], answer: 1, why: 'To confess is to admit having done something wrong.' }
  ] },
  { start: 'pay', steps: [
    { hint: 'Pay someone back for expenses they covered.', choices: ['reimburse', 'invoice', 'charge'], answer: 0, why: 'Reimburse means repaying someone for a cost they incurred.' },
    { hint: 'Narrow the repayment to returning the price a customer paid.', choices: ['deposit', 'refund', 'lend'], answer: 1, why: 'To refund is to give back money that was paid.' },
    { hint: 'Switch from returning a payment to officially cancelling a fee before payment.', choices: ['collect', 'credit', 'waive'], answer: 2, why: 'To waive a fee is to give up the right to charge it.' }
  ] },
  { start: 'stop', steps: [
    { hint: 'Make the stop temporary, with an intention to resume.', choices: ['abandon', 'complete', 'pause'], answer: 2, why: 'A pause is a temporary stop.' },
    { hint: 'Make the interruption an official temporary stop to an activity or rule.', choices: ['suspend', 'continue', 'cancel'], answer: 0, why: 'Suspend can mean formally stopping something for a period.' },
    { hint: 'Bring a contract to an end.', choices: ['renew', 'terminate', 'endorse'], answer: 1, why: 'Terminate means to end a contract or other arrangement.' }
  ] },
  { start: 'approve', steps: [
    { hint: 'Grant official permission for someone to take an action.', choices: ['acknowledge', 'authorise', 'propose'], answer: 1, why: 'To authorise is to grant official permission.' },
    { hint: 'Make an agreement formally valid through official confirmation.', choices: ['draft', 'circulate', 'ratify'], answer: 2, why: 'To ratify is to give formal approval to an agreement.' },
    { hint: 'Withdraw a permission previously granted.', choices: ['revoke', 'extend', 'recognise'], answer: 0, why: 'To revoke is to officially cancel a permission or right.' }
  ] },
  { start: 'join', steps: [
    { hint: 'Join an organisation by formally signing up as a new member.', choices: ['appoint', 'reinstate', 'enrol'], answer: 2, why: 'To enrol is to register officially.' },
    { hint: 'Switch to assigning someone to an official role.', choices: ['appoint', 'attend', 'resign'], answer: 0, why: 'To appoint is to choose someone for an official position.' },
    { hint: 'Move someone to a higher-ranking role.', choices: ['transfer', 'promote', 'demote'], answer: 1, why: 'To promote is to move someone to a more senior position.' }
  ] },
  { start: 'help', steps: [
    { hint: 'Help by making a process easier to carry out.', choices: ['fund', 'facilitate', 'assign'], answer: 1, why: 'To facilitate is to make an action or process easier.' },
    { hint: 'Help opposing sides find a settlement as a neutral third party.', choices: ['enforce', 'demand', 'mediate'], answer: 2, why: 'To mediate is to help parties reach their own agreement.' },
    { hint: 'As a neutral third party, decide the dispute yourself.', choices: ['arbitrate', 'advise', 'consult'], answer: 0, why: 'An arbitrator hears the parties and makes a decision.' }
  ] },
  { start: 'check', steps: [
    { hint: 'Check that a specific figure is accurate.', choices: ['outline', 'verify', 'approximate'], answer: 1, why: 'To verify is to establish that something is accurate.' },
    { hint: 'Expand the check to a systematic review of financial records.', choices: ['predict', 'record', 'audit'], answer: 2, why: 'An audit is a systematic examination of records.' },
    { hint: 'Compare performance against a recognised standard.', choices: ['benchmark', 'reconcile', 'inspect'], answer: 0, why: 'To benchmark is to compare with a reference standard.' }
  ] },
  { start: 'choose', steps: [
    { hint: 'Reduce a large pool of candidates to a small group for further consideration.', choices: ['appoint', 'recruit', 'shortlist'], answer: 2, why: 'To shortlist is to select a small group from a larger pool.' },
    { hint: 'Put those candidates in order of suitability.', choices: ['rank', 'notify', 'appoint'], answer: 0, why: 'To rank is to put people or things in order.' },
    { hint: 'Propose one person for an award.', choices: ['evaluate', 'nominate', 'announce'], answer: 1, why: 'To nominate is to formally propose someone for an award or position.' }
  ] },
  { start: 'write', steps: [
    { hint: 'Write a first version that you expect to revise.', choices: ['publish', 'draft', 'transcribe'], answer: 1, why: 'A draft is a preliminary version.' },
    { hint: 'Work through the draft specifically to catch spelling and punctuation errors.', choices: ['expand', 'rewrite', 'proofread'], answer: 2, why: 'To proofread is to check text for surface errors.' },
    { hint: 'Now make the finished text publicly available.', choices: ['publish', 'archive', 'redraft'], answer: 0, why: 'Publishing makes a work available to readers.' }
  ] },
  { start: 'reduce', steps: [
    { hint: 'Reduce the severity of an adverse effect.', choices: ['intensify', 'eliminate', 'mitigate'], answer: 2, why: 'Mitigate means making harm or severity less pronounced.' },
    { hint: 'Go further by stopping the problem from happening.', choices: ['prevent', 'ease', 'accept'], answer: 0, why: 'To prevent a problem is to stop it from occurring.' },
    { hint: 'Completely remove a problem that already exists.', choices: ['monitor', 'eradicate', 'contain'], answer: 1, why: 'To eradicate a problem is to eliminate it entirely.' }
  ] },
  { start: 'tell', steps: [
    { hint: 'Tell someone the key facts they need before a meeting.', choices: ['brief', 'debrief', 'warn'], answer: 0, why: 'To brief someone is to give them essential information before an activity.' },
    { hint: 'Move to after the meeting and ask participants to report what happened.', choices: ['invite', 'debrief', 'notify'], answer: 1, why: 'To debrief participants is to review what happened with them afterwards.' },
    { hint: 'Capture the main points from that account in fewer words.', choices: ['rehearse', 'investigate', 'summarise'], answer: 2, why: 'To summarise is to express the main points concisely.' }
  ] },
  { start: 'keep', steps: [
    { hint: 'Keep something you already have when there is a choice to give it up.', choices: ['return', 'retain', 'retrieve'], answer: 1, why: 'To retain is to continue to hold or have something.' },
    { hint: 'Store inactive records so they can be accessed in the future.', choices: ['duplicate', 'index', 'archive'], answer: 2, why: 'To archive records is to store them for later reference.' },
    { hint: 'Get one of those stored records back for use.', choices: ['retrieve', 'retain', 'catalogue'], answer: 0, why: 'To retrieve is to get something back from storage.' }
  ] },
  { start: 'show', steps: [
    { hint: 'Show what a point means by using an example.', choices: ['illustrate', 'list', 'assert'], answer: 0, why: 'To illustrate a point is to explain it through an example.' },
    { hint: 'Support a claim by providing evidence for it.', choices: ['describe', 'substantiate', 'suggest'], answer: 1, why: 'To substantiate is to supply evidence for a claim.' },
    { hint: 'Use evidence to establish that a claim is false.', choices: ['qualify', 'verify', 'disprove'], answer: 2, why: 'To disprove is to show that something is false.' }
  ] },
  { start: 'move', steps: [
    { hint: 'Move a meeting to a later time.', choices: ['cancel', 'postpone', 'advance'], answer: 1, why: 'To postpone is to delay an event.' },
    { hint: 'Give the postponed meeting a new date.', choices: ['hold', 'announce', 'reschedule'], answer: 2, why: 'To reschedule is to arrange a fresh time or date.' },
    { hint: 'Give up on holding the meeting altogether.', choices: ['cancel', 'adjourn', 'confirm'], answer: 0, why: 'To cancel is to decide that a planned event will not take place.' }
  ] }
];
