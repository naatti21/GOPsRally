// Medals for lap times. They follow from the best times this device already
// keeps, in any car, so there is nothing more to save.

export const MEDALS=["bronze","silver","gold"];
// Seconds for bronze, silver and gold, set from the test driver's laps: its very
// best are 10 to 25 % under gold. Both directions of a course share the times.
export const TARGETS={ridge:[75,64,57],rain:[119,98,83],frost:[109,94,84],salmon:[102,84,70],lynx:[122,101,84],bear:[132,112,96]};
// 0 none, 1 bronze, 2 silver, 3 gold.
export const medalFor=(course,seconds)=>seconds==null?0:TARGETS[course].filter(target=>seconds<=target).length;
