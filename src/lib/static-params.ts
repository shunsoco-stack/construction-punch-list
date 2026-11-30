const seedProjects = [
  { id: "naginiwa", count: 13 },
  { id: "mizumori", count: 14 },
];

export function projectStaticParams() {
  return seedProjects.map(({ id }) => ({ id }));
}

export function issueStaticParams() {
  return seedProjects.flatMap(({ id, count }) =>
    Array.from({ length: count }, (_, index) => ({
      id: id + "-" + String(index + 1).padStart(2, "0"),
    })),
  );
}
