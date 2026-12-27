// Medals for stage times. They follow from the best times this device already
// keeps, in any car, so there is nothing more to save.

export const MEDALS=["bronze","silver","gold"];
// Seconds for bronze, silver and gold, set from the test driver, whose best run
// takes 64 s either way. Both directions share the times.
export const TARGETS={ouninpohja:[94,80,72]};
// 0 none, 1 bronze, 2 silver, 3 gold.
export const medalFor=(course,seconds)=>seconds==null?0:TARGETS[course].filter(target=>seconds<=target).length;
