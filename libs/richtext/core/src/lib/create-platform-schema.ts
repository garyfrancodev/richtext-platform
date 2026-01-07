import { schema as basicSchema } from 'prosemirror-schema-basic';
import { createSchemaWithDogies } from './schema-dogies';
import { createSchemaWithNumberedBullets } from './schema-numbered-bullets';
import { createSchemaWithHeaderTemplate } from './schema-header-template';
import { createSchemaWithMicroapps } from './schema-microapps';
import { createSchemaWithInlineComments } from './schema-inline-comments';

export function createPlatformSchema() {
  return createSchemaWithMicroapps(
    createSchemaWithHeaderTemplate(
      createSchemaWithNumberedBullets(
        createSchemaWithDogies(
          createSchemaWithInlineComments(basicSchema)
        )
      )
    )
  );
}

