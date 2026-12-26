# Kids and dads (stage 3 of the 100 ideas)

Ideas 21.1 to 21.10. A room in Explore, `dads`, pages under /StudyBible/dads/. Words in tool/rooms/dads.py (run tool/rooms/build_rooms.py), state in web/src/rooms/dads.ts (`keep('dad')`, on the device only, not in the backup).

| Page | File | What it does |
|---|---|---|
| Dad's shelf | Shelf | record one of the fifty stories or your own; the child sees only covers |
| The goodnight blessing | Blessing | a blessing with the child's name, recorded |
| Dad's away | Away | thirty nights recorded in an evening, one opens a night; printed with lines to write on for a parent who is locked up |
| Two homes, one story | Homes | both phones count from the same day; a code such as S07-261226, nothing is sent |
| Talk in the truck | Truck | 24 talks, read out by the phone |
| Saturday builds | Builds | twenty things to make, with a printed plan |
| The question jar | Jar | 32 ready answers; Siege helps with others (POST /siege/child) |
| Learn it together | Both | 26 verses, each says it to the other |
| First Bible day | Firstbible | words for a ceremony, and a page for the front of the Bible |
| The growing-up book | Growing | sayings, prayers and drawings by year, printed as a book |

- **Children first:** no child's recording, name or picture goes to the site. The question jar sends the question and the age. A question that sounds like danger gets no answer from Siege, only what to do.
- **From phone to phone:** `pack` and `unpack` make one file (`B4LSHELF`, the length of the list, the list, the recordings). The family sends it itself. In the app the file is chosen with `Device.openAny`. A file with a part missing is refused whole.
- Kids mode shows only the child's side (`host.kids`). `lastTape` (lib/rooms/rooms_page.dart) and KidsHome.svelte put the newest recording on the children's first page.
- **Print:** web/src/rooms/print/plain.ts sets headings, words, lines and photos on pages; parts/Paper.svelte makes the PDF. Use both for anything handed out on paper.
- Still open: a real voice to test with (the owner's would be best), and a week of stories with the internet off on a real phone.
