// The script the first page opens on (release 0.1, step 2): the beginning of "Taking up
// training", the first of the example projects. It is shown and can be edited; nothing runs
// it yet, since the engine is step 5a.
export const FIRST_SCRIPT = `// Taking up training: who took up a course offered by lot
let staff = dataset(staff)

staff.summary([age, distance, tenure, productivity])

let m1 = staff.glm(training ~ offer + age + distance + region, family: binomial)
m1.summary(exponentiate: true)
`;
